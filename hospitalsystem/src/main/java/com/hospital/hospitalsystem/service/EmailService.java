package com.hospital.hospitalsystem.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromEmail;

    @Value("${app.frontend.url}")
    private String frontendUrl;

    // ─── Generic Send ────────────────────────────────────────────────
    private void send(String to, String subject, String htmlBody) {
        try {
            sendRequired(to, subject, htmlBody);
        } catch (Exception e) {
            System.err.println("Notification email delivery failed.");
        }
    }

    // ─── Email Header & Footer ───────────────────────────────────────
    private String header() {
        return """
            <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);">
              <div style="background:linear-gradient(135deg,#1a73e8,#0d47a1);padding:30px;text-align:center;">
                <h1 style="color:#ffffff;margin:0;font-size:28px;letter-spacing:2px;">🏥 MediBook</h1>
                <p style="color:#bbdefb;margin:5px 0 0;font-size:13px;">Hospital Appointment System</p>
              </div>
              <div style="padding:30px;">
            """;
    }

    private String footer() {
        return """
                <div style="margin-top:30px;padding-top:20px;border-top:1px solid #e0e0e0;text-align:center;">
                  <p style="color:#9e9e9e;font-size:12px;margin:0;">This is an automated email from MediBook.</p>
                  <p style="color:#9e9e9e;font-size:12px;margin:5px 0 0;">Please do not reply to this email.</p>
                  <p style="color:#9e9e9e;font-size:11px;margin:10px 0 0;">© 2026 MediBook Hospital Appointment System</p>
                </div>
              </div>
            </div>
            """;
    }

    private String appointmentTable(String doctorName, String specialization,
                                    String hospitalName, String date,
                                    String time, int token) {
        return """
            <table style="width:100%%;border-collapse:collapse;margin:20px 0;border-radius:8px;overflow:hidden;">
              <tr style="background:#e3f2fd;">
                <td style="padding:12px 15px;font-weight:600;color:#1565c0;width:40%%;border-bottom:1px solid #bbdefb;">👨‍⚕️ Doctor</td>
                <td style="padding:12px 15px;color:#212121;border-bottom:1px solid #bbdefb;">Dr. %s</td>
              </tr>
              <tr>
                <td style="padding:12px 15px;font-weight:600;color:#1565c0;border-bottom:1px solid #f0f0f0;">🩺 Specialization</td>
                <td style="padding:12px 15px;color:#212121;border-bottom:1px solid #f0f0f0;">%s</td>
              </tr>
              <tr style="background:#fafafa;">
                <td style="padding:12px 15px;font-weight:600;color:#1565c0;border-bottom:1px solid #f0f0f0;">🏥 Hospital</td>
                <td style="padding:12px 15px;color:#212121;border-bottom:1px solid #f0f0f0;">%s</td>
              </tr>
              <tr>
                <td style="padding:12px 15px;font-weight:600;color:#1565c0;border-bottom:1px solid #f0f0f0;">📅 Date</td>
                <td style="padding:12px 15px;color:#212121;border-bottom:1px solid #f0f0f0;">%s</td>
              </tr>
              <tr style="background:#fafafa;">
                <td style="padding:12px 15px;font-weight:600;color:#1565c0;border-bottom:1px solid #f0f0f0;">🕐 Time</td>
                <td style="padding:12px 15px;color:#212121;border-bottom:1px solid #f0f0f0;">%s</td>
              </tr>
              <tr style="background:#e8f5e9;">
                <td style="padding:12px 15px;font-weight:600;color:#2e7d32;">🎫 Token Number</td>
                <td style="padding:15px;font-size:24px;font-weight:700;color:#2e7d32;">#%d</td>
              </tr>
            </table>
            """.formatted(escape(doctorName), escape(specialization), escape(hospitalName), date, time, token);
    }

    // ─── 1. Email Verification OTP ──────────────────────────────────
    // ─── 1. Email Verification OTP ──────────────────────────────────
    public void sendVerificationOtp(String to, String name, String otp) {
        String subject = "Verify Your Email – MediBook";
        String body = header() + """
        <h2 style="color:#1a73e8;margin-top:0;">Verify Your Email Address</h2>
        <p style="color:#424242;">Hi <strong>%s</strong>,</p>
        <p style="color:#424242;">Welcome to MediBook! Please verify your email address using the OTP below to activate your account.</p>
        <div style="text-align:center;margin:30px 0;">
          <div style="display:inline-block;background:linear-gradient(135deg,#e3f2fd,#bbdefb);border:2px dashed #1a73e8;border-radius:12px;padding:20px 40px;">
            <p style="margin:0;color:#9e9e9e;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Your OTP Code</p>
            <p style="margin:10px 0 0;font-size:42px;font-weight:700;letter-spacing:12px;color:#1a73e8;">%s</p>
          </div>
        </div>
        <div style="background:#fff3e0;border-left:4px solid #ff9800;padding:12px 15px;border-radius:4px;margin:20px 0;">
          <p style="margin:0;color:#e65100;font-size:13px;">⏱️ This OTP expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
        </div>
        <p style="color:#757575;font-size:13px;">If you did not create a MediBook account, please ignore this email.</p>
        """.formatted(escape(name), otp) + footer();

        // ── Throws exception if email is undeliverable ────────────────
        sendRequired(to, subject, body);
    }

    private void sendRequired(String to, String subject, String body) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom("MediBook <" + fromEmail + ">");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(body, true);
            mailSender.send(message);
        } catch (Exception e) {
            throw new RuntimeException(
                    "Email could not be sent. Check the address or try again later.");
        }
    }

    // ─── 2. Password Reset OTP ──────────────────────────────────────
    public void sendPasswordResetOtp(String to, String name, String otp) {
        String subject = "Password Reset Request – MediBook";
        String body = header() + """
            <h2 style="color:#f57c00;margin-top:0;">Password Reset Request</h2>
            <p style="color:#424242;">Hi <strong>%s</strong>,</p>
            <p style="color:#424242;">We received a request to reset your MediBook password. Use the OTP below to proceed.</p>
            <div style="text-align:center;margin:30px 0;">
              <div style="display:inline-block;background:linear-gradient(135deg,#fff8e1,#ffecb3);border:2px dashed #f57c00;border-radius:12px;padding:20px 40px;">
                <p style="margin:0;color:#9e9e9e;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Password Reset OTP</p>
                <p style="margin:10px 0 0;font-size:42px;font-weight:700;letter-spacing:12px;color:#f57c00;">%s</p>
              </div>
            </div>
            <div style="background:#fff3e0;border-left:4px solid #ff9800;padding:12px 15px;border-radius:4px;margin:20px 0;">
              <p style="margin:0;color:#e65100;font-size:13px;">⏱️ This OTP expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
            </div>
            <p style="color:#757575;font-size:13px;">If you did not request a password reset, please ignore this email and your password will remain unchanged.</p>
            """.formatted(escape(name), otp) + footer();
        sendRequired(to, subject, body);
    }

    public void sendBookingRequest(String to, String patientName, String doctorName,
                                   String specialization, String hospitalName, String date,
                                   String time, int token) {
        String body = header() + """
            <h2>Appointment requested</h2>
            <p>Hi %s, your request is pending. Wait for the clinic to confirm before travelling.</p>
            """.formatted(escape(patientName))
                + appointmentTable(doctorName, specialization, hospitalName, date, time, token)
                + footer();
        send(to, "Appointment Pending – MediBook", body);
    }

    private String escape(String text) {
        return org.springframework.web.util.HtmlUtils.htmlEscape(text == null ? "" : text);
    }

    // ─── 3. Booking Confirmation ─────────────────────────────────────
    public void sendBookingConfirmation(String to, String patientName,
                                        String doctorName, String specialization,
                                        String hospitalName, String date,
                                        String time, int token) {
        String subject = "Appointment Confirmed – MediBook";
        String body = header() + """
            <div style="text-align:center;margin-bottom:25px;">
              <div style="display:inline-block;background:#e8f5e9;border-radius:50%%;padding:15px;">
                <span style="font-size:36px;">✅</span>
              </div>
              <h2 style="color:#2e7d32;margin:10px 0 0;">Appointment Confirmed!</h2>
            </div>
            <p style="color:#424242;">Hi <strong>%s</strong>,</p>
            <p style="color:#424242;">Your appointment has been successfully booked. Here are your appointment details:</p>
            """.formatted(escape(patientName))
                + appointmentTable(doctorName, specialization, hospitalName, date, time, token)
                + """
            <div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:12px 15px;border-radius:4px;margin:20px 0;">
              <p style="margin:0;color:#2e7d32;font-size:13px;">📌 Please arrive <strong>10 minutes early</strong> and carry a valid ID and any previous medical records.</p>
            </div>
            <p style="color:#757575;font-size:13px;">To view or manage your appointments, visit <a href="%s" style="color:#1a73e8;">MediBook</a>.</p>
            """.formatted(frontendUrl) + footer();
        send(to, subject, body);
    }

    // ─── 4. Appointment Cancellation ────────────────────────────────
    public void sendCancellationNotice(String to, String patientName,
                                       String doctorName, String specialization,
                                       String hospitalName, String date,
                                       String time, int token) {
        String subject = "Appointment Cancelled – MediBook";
        String body = header() + """
            <div style="text-align:center;margin-bottom:25px;">
              <div style="display:inline-block;background:#ffebee;border-radius:50%%;padding:15px;">
                <span style="font-size:36px;">❌</span>
              </div>
              <h2 style="color:#c62828;margin:10px 0 0;">Appointment Cancelled</h2>
            </div>
            <p style="color:#424242;">Hi <strong>%s</strong>,</p>
            <p style="color:#424242;">Your appointment has been cancelled. Here were your appointment details:</p>
            """.formatted(escape(patientName))
                + appointmentTable(doctorName, specialization, hospitalName, date, time, token)
                + """
            <div style="background:#ffebee;border-left:4px solid #f44336;padding:12px 15px;border-radius:4px;margin:20px 0;">
              <p style="margin:0;color:#c62828;font-size:13px;">❗ If you did not cancel this appointment, please contact us immediately.</p>
            </div>
            <p style="color:#424242;">You can book a new appointment anytime at <a href="%s" style="color:#1a73e8;">MediBook</a>.</p>
            """.formatted(frontendUrl) + footer();
        send(to, subject, body);
    }

    // ─── 5. Appointment Completed ────────────────────────────────────
    public void sendCompletionNotice(String to, String patientName,
                                     String doctorName, String specialization,
                                     String hospitalName, String date,
                                     String time, int token) {
        String subject = "Appointment Completed – MediBook";
        String body = header() + """
            <div style="text-align:center;margin-bottom:25px;">
              <div style="display:inline-block;background:#e3f2fd;border-radius:50%%;padding:15px;">
                <span style="font-size:36px;">🎉</span>
              </div>
              <h2 style="color:#1565c0;margin:10px 0 0;">Appointment Completed</h2>
            </div>
            <p style="color:#424242;">Hi <strong>%s</strong>,</p>
            <p style="color:#424242;">Your appointment has been successfully completed. We hope you had a great experience!</p>
            """.formatted(escape(patientName))
                + appointmentTable(doctorName, specialization, hospitalName, date, time, token)
                + """
            <div style="background:#e3f2fd;border-left:4px solid #1a73e8;padding:12px 15px;border-radius:4px;margin:20px 0;">
              <p style="margin:0;color:#1565c0;font-size:13px;">💙 Thank you for choosing MediBook. We wish you good health!</p>
            </div>
            <p style="color:#424242;">Need to book another appointment? Visit <a href="%s" style="color:#1a73e8;">MediBook</a>.</p>
            """.formatted(frontendUrl) + footer();
        send(to, subject, body);
    }

    // ─── 6. Doctor Account Created ───────────────────────────────────
    public void sendDoctorAccountCreated(String to, String doctorName) {
        String subject = "Your Doctor Account is Ready – MediBook";
        String body = header() + """
            <h2 style="color:#1a73e8;margin-top:0;">Welcome to MediBook, Dr. %s! 👨‍⚕️</h2>
            <p style="color:#424242;">Your doctor account has been created by the administrator.</p>
            <div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:12px 15px;border-radius:4px;margin:20px 0;">
              <p style="margin:0;color:#2e7d32;font-size:13px;">✅ Your account is active. Please contact your administrator for your login credentials.</p>
            </div>
            <p style="color:#424242;">Once you have your credentials, you can log in at:</p>
            <div style="text-align:center;margin:20px 0;">
              <a href="%s" style="background:#1a73e8;color:#ffffff;padding:12px 30px;border-radius:6px;text-decoration:none;font-weight:600;">Login to MediBook</a>
            </div>
            <p style="color:#757575;font-size:13px;">If you have any issues, please contact your hospital administrator.</p>
            """.formatted(escape(doctorName), frontendUrl) + footer();
        send(to, subject, body);
    }
}
