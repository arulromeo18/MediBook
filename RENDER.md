# MediBook on Render

This repository can run as one Docker web service. The React website and Spring Boot API share the same HTTPS address. The backend serves React routes, including page refreshes, and sends mail through the [Gmail API](https://developers.google.com/workspace/gmail/api/guides/sending). MongoDB Atlas keeps the data outside the container.

**For demonstrations with synthetic data.** Render [free services](https://render.com/docs/free) sleep after 15 idle minutes and have a cold start. This configuration has no background pinger. Do not use the free demo with real patient information.

## Prepare the accounts privately

### Remove old access

Before using this version, revoke the exposed Gmail app password in [Google Account](https://myaccount.google.com/apppasswords), rotate the Atlas database user's password or replace the old user, and retire the old signing key. Review any reused demo passwords too. Do this even if the old website is retired. Changes can break older deployments still using those credentials. A new Render service cannot revoke access elsewhere.

Keep credentials out of Git, build arguments, browser code, logs and chat. Review the [existing database upgrade notes](README.md#upgrading-an-existing-database) before pointing a new service at any existing records. Use a new, empty database for the first rehearsal.

### Authorize Gmail once

Use a Gmail account dedicated to the demo. The backend needs only [permission to send email](https://developers.google.com/workspace/gmail/api/auth/scopes). No mail read or delete permission is requested.

1. In [Google Cloud](https://console.cloud.google.com/), create or select a project and enable the Gmail API. Configure the consent screen under Google Auth Platform. Under Data Access select `https://www.googleapis.com/auth/gmail.send`. If the app is external and in Testing, add the sender account to the test user list under Audience.
2. In Clients, create an OAuth client with application type **Desktop app**. Download its JSON and keep it outside the repository. [Google's setup guide](https://developers.google.com/workspace/guides/create-credentials#desktop_app)
3. On your own computer with Node.js 22 or newer, open the repository and run the following with your actual path and sender address.

```sh
cd tools/gmail
npm ci
npm start -- "/path/to/downloaded-client.json" "your-sender@example.com"
```

4. Open the printed local link on the same computer within five minutes. Choose the exact sender account you entered and approve the send-only request. The tool uses a random loopback port and [Google's desktop OAuth flow](https://developers.google.com/identity/protocols/oauth2/native-app). There is no public callback to expose or register on Render.
5. Save the four values shown once in the local browser window to a password manager. Close the tab afterwards. The helper does not print these values to the terminal or write them to a file. Stop before creating a Render service if you only want to prepare.

**Token lifetime.** External apps in Testing normally receive a [seven-day refresh token](https://developers.google.com/identity/protocols/oauth2#expiration) for this scope. For a longer-lived deployment, review Google's publishing and verification requirements and authorize the sender again after changing the publishing status. Re-run the setup tool after a revocation or an expired grant.

## When you decide to deploy

Creating a Blueprint launches the first deployment. These steps are for later.

1. In Render, choose **New → Blueprint**, connect the repository and select `codex/medibook-render`. Use the root [render.yaml](render.yaml). If you copy the project to a new repository, set the Blueprint branch to the branch containing these files.
2. Check that the plan is **Free**, the runtime is **Docker**, the root directory is the repository root and the health path is `/healthz`. The root [Dockerfile](Dockerfile) builds both parts. The file under `hospitalsystem/` builds just the API.
3. Supply the five private settings below. Use a dedicated Atlas database user, URL-encode reserved characters in its password and allow the service's outbound addresses in the Atlas project's network access settings. If the first startup cannot connect, check Render's **Connect → Outbound** details and Atlas network access before retrying.

| Render setting | Source |
| --- | --- |
| `SPRING_DATA_MONGODB_URI` | A new MongoDB connection string for the database user |
| `GMAIL_SENDER` | The sending address used during consent |
| `GMAIL_CLIENT_ID` | Desktop OAuth client ID |
| `GMAIL_CLIENT_SECRET` | Desktop OAuth client secret |
| `GMAIL_REFRESH_TOKEN` | The refresh token from the local setup page |

4. The Blueprint generates a fresh `JWT_SECRET`. It uses `hospitaldb` and `Asia/Kolkata` by default. Override `MEDIBOOK_DATABASE` and `CLINIC_ZONE` if needed. Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Set `FRONTEND_URL` to the full HTTPS origin without a trailing slash if you use a custom domain. Leave `REACT_APP_API_URL` unset for this combined build.
5. Review the plan and settings before starting. The Blueprint disables automatic code deployments. A later update requires a manual deploy. A running app keeps its existing settings until the new configuration takes effect.

## Check the first deployment

- Visit `/healthz` and expect `{"status":"up"}`. This checks whether the Java HTTP server is responsive. It does not send mail or read patient records.
- Verify the public doctor directory loads, then create a synthetic account using a mailbox you control. Confirm that the OTP arrives and the link points to your new site. Follow [first admin setup](README.md#3-initialize-the-directory).
- Test a request, approval, cancellation, rebooking and doctor completion. Check messages in your inbox and verify the queue number and status in the site.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Build cannot find the React source | Use the repository root and the root Dockerfile |
| Backend cannot start | Check all five private settings, the generated signing key, Atlas connectivity, index permissions and the database name |
| Login works but registration cannot send an OTP | Check that Gmail API is enabled, the grant is valid and the client ID, client secret and refresh token belong together |
| Gmail rejects a notification | An accepted appointment stays saved. Check its status before trying again. The API refreshes once on a 401 and avoids automatic repeat sends on ambiguous timeouts. |
| First visit is slow | Allow time for the free web service to wake up |
| Browser displays an outdated site | Confirm the deployed commit and the selected branch. Automatic deploys are off. |

See [Render's Blueprint reference](https://render.com/docs/blueprint-spec), [default variables](https://render.com/docs/environment-variables) and [outbound IP guide](https://render.com/docs/outbound-ip-addresses).
