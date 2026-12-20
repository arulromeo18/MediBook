package com.hospital.hospitalsystem.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Properties;

import static java.nio.charset.StandardCharsets.UTF_8;

/** One send-only Gmail account. No mailbox read permissions or inbound OAuth endpoint. */
@Service
public final class GmailDelivery {
    private static final Logger log = LoggerFactory.getLogger(GmailDelivery.class);
    private static final String FAILURE = "Email could not be sent. Please try again later.";
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4)).followRedirects(HttpClient.Redirect.NEVER).build();
    private final Session mime = Session.getInstance(new Properties());
    private final ObjectMapper json;
    private final String sender;
    private final String refreshForm;
    private final URI tokenEndpoint;
    private final URI sendEndpoint;
    private String accessToken;
    private Instant renewAt = Instant.EPOCH;

    public GmailDelivery(ObjectMapper json, @Value("${gmail.sender}") String sender,
                         @Value("${gmail.client-id}") String clientId,
                         @Value("${gmail.client-secret}") String secret,
                         @Value("${gmail.refresh-token}") String refresh,
                         @Value("${gmail.fixture-port:0}") int fixturePort) {
        this.json = json;
        if (sender.isBlank() || clientId.isBlank() || secret.isBlank() || refresh.isBlank()) {
            throw new IllegalArgumentException("Set the sender and all Gmail OAuth settings.");
        }
        this.sender = sender;
        try {
            new InternetAddress(sender, true).validate();
        } catch (MessagingException invalid) {
            throw new IllegalArgumentException("Check GMAIL_SENDER.");
        }
        refreshForm = "grant_type=refresh_token&client_id=" + URLEncoder.encode(clientId, UTF_8)
                + "&client_secret=" + URLEncoder.encode(secret, UTF_8)
                + "&refresh_token=" + URLEncoder.encode(refresh, UTF_8);
        if (fixturePort == 0) {
            tokenEndpoint = URI.create("https://oauth2.googleapis.com/token");
            sendEndpoint = URI.create("https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
        } else {
            // The local contract suite can only use dummy credentials. Never redirect actual tokens.
            if (fixturePort < 1 || fixturePort > 65535 || !"fixture@example.invalid".equals(sender)
                    || !"fixture-client".equals(clientId) || !"fixture+secret&".equals(secret)
                    || !"fixture/refresh=".equals(refresh)) {
                throw new IllegalArgumentException("Gmail fixture requires test-only settings.");
            }
            String base = "http://127.0.0.1:" + fixturePort;
            tokenEndpoint = URI.create(base + "/token");
            sendEndpoint = URI.create(base + "/gmail/v1/users/me/messages/send");
        }
    }

    public void send(String recipient, String subject, String html) {
        try {
            MimeMessage message = new MimeMessage(mime);
            message.setFrom(new InternetAddress(sender, "MediBook", UTF_8.name()));
            InternetAddress address = new InternetAddress(recipient, true);
            address.validate();
            if (address.isGroup()) throw new MessagingException();
            message.setRecipient(Message.RecipientType.TO, address);
            message.setSubject(subject, UTF_8.name());
            message.setText(html, UTF_8.name(), "html");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            message.writeTo(bytes);
            String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes.toByteArray());
            String data = json.writeValueAsString(Map.of("raw", raw));
            String current = token(null);
            var reply = submit(data, current);
            // Retry only an explicit authentication rejection. A timeout might mean mail was sent.
            if (reply.statusCode() == 401) reply = submit(data, token(current));
            if (reply.statusCode() != 200 || parse(reply).path("id").asText("").isBlank()) {
                log.warn("Gmail send failed (HTTP {})", reply.statusCode());
                throw new IOException();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(FAILURE);
        } catch (MessagingException | IOException | IllegalArgumentException e) {
            // Never expose the provider response, message content, addresses or credentials.
            log.warn("Gmail request failed ({})", e.getClass().getSimpleName());
            throw new IllegalStateException(FAILURE);
        }
    }

    private HttpResponse<String> submit(String data, String token) throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(sendEndpoint).timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(data)).build();
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private JsonNode parse(HttpResponse<String> reply) throws IOException {
        JsonNode value = json.readTree(reply.body());
        if (value == null || !value.isObject()) throw new IOException();
        return value;
    }

    // Concurrent sends share one token refresh, including when the same old token is rejected.
    private synchronized String token(String rejected) throws IOException, InterruptedException {
        Instant now = Instant.now();
        if (accessToken != null && !accessToken.equals(rejected) && now.isBefore(renewAt)) return accessToken;
        accessToken = null;
        var request = HttpRequest.newBuilder(tokenEndpoint).timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(refreshForm)).build();
        var reply = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (reply.statusCode() != 200) {
            log.warn("Gmail authorization failed (HTTP {}). Check the sender's OAuth grant.", reply.statusCode());
            throw new IOException();
        }
        JsonNode result = parse(reply);
        String value = result.path("access_token").asText("");
        if (value.isBlank()) throw new IOException();
        renewAt = now.plusSeconds(Math.max(0, result.path("expires_in").asInt(0) - 60));
        accessToken = value;
        return value;
    }

    @PreDestroy
    void close() {
        http.close();
    }
}
