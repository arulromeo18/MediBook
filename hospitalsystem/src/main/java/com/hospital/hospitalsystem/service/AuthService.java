package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.dto.AuthResponse;
import com.hospital.hospitalsystem.dto.LoginRequest;
import com.hospital.hospitalsystem.dto.RegisterRequest;
import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.PasswordResetOtp;
import com.hospital.hospitalsystem.model.Patient;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.PasswordResetOtpRepository;
import com.hospital.hospitalsystem.repository.PatientRepository;
import com.hospital.hospitalsystem.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import java.time.LocalDateTime;
import java.security.SecureRandom;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final MongoTemplate mongo;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final PasswordResetOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;
    private final EmailService emailService;

    @Value("${otp.expiry.minutes:10}")
    private int otpExpiryMinutes;

    // ─── Generate 6-digit OTP ────────────────────────────────────────
    private String generateOtp() {
        return String.format("%06d", new SecureRandom().nextInt(1_000_000));
    }

    // ─── 1. Register Patient ─────────────────────────────────────────
    public String register(RegisterRequest request) {
        if (patientRepository.existsByEmail(request.getEmail()) || doctorRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email already registered");
        }

        String otp = generateOtp();

        Patient patient = new Patient();
        patient.setName(request.getName());
        patient.setEmail(request.getEmail());
        patient.setPassword(passwordEncoder.encode(request.getPassword()));
        patient.setPhone(request.getPhone());
        patient.setAge(request.getAge());
        patient.setRole("ROLE_PATIENT");
        patient.setEmailVerified(false);
        patient.setVerificationOtp(otp);
        patient.setOtpExpiry(LocalDateTime.now().plusMinutes(otpExpiryMinutes));

        patientRepository.save(patient);

        try {
            emailService.sendVerificationOtp(
                    patient.getEmail(), patient.getName(), otp);
        } catch (RuntimeException e) {
            patientRepository.delete(patient);
            throw new RuntimeException(
                    "Verification email could not be sent. Check the address or try again later.");
        }

        return "Registration successful. " +
                "Please check your email for the OTP.";
    }

    // ─── 2. Verify Email OTP ─────────────────────────────────────────
    public AuthResponse verifyEmail(String email, String otp) {
        Patient patient = patientRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Account not found"));

        if (patient.isEmailVerified()) {
            throw new RuntimeException(
                    "Email already verified. Please login.");
        }

        if (patient.getVerificationOtp() == null) {
            throw new RuntimeException(
                    "No OTP found. Please request a new one.");
        }

        if (LocalDateTime.now().isAfter(patient.getOtpExpiry())) {
            throw new RuntimeException(
                    "OTP has expired. Please request a new one.");
        }

        if (!patient.getVerificationOtp().equals(otp)) {
            throw new RuntimeException(
                    "Invalid OTP. Please try again.");
        }

        patient.setEmailVerified(true);
        patient.setVerificationOtp(null);
        patient.setOtpExpiry(null);
        patientRepository.save(patient);

        String token = jwtUtil.generateToken(
                patient.getEmail(), patient.getRole());
        return new AuthResponse(
                patient.getId(), token, patient.getRole(),
                patient.getName(), patient.getEmail());
    }

    // ─── 3. Resend Verification OTP ──────────────────────────────────
    public String resendVerificationOtp(String email) {
        Patient patient = patientRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Account not found"));

        if (patient.isEmailVerified()) {
            throw new RuntimeException(
                    "Email already verified. Please login.");
        }

        String otp = generateOtp();
        // Keep the last delivered code usable if Gmail rejects this resend.
        emailService.sendVerificationOtp(patient.getEmail(), patient.getName(), otp);
        var current = Query.query(Criteria.where("id").is(patient.getId())
                .and("emailVerified").ne(true).and("verificationOtp").is(patient.getVerificationOtp()));
        var update = Update.update("verificationOtp", otp)
                .set("otpExpiry", LocalDateTime.now().plusMinutes(otpExpiryMinutes));
        if (mongo.updateFirst(current, update, Patient.class).getMatchedCount() == 0)
            throw new IllegalStateException("Verification has changed. Please check your account.");
        return "New OTP sent to your email.";
    }

    // ─── 4. Login ────────────────────────────────────────────────────
    public AuthResponse login(LoginRequest request) {

        Patient patient = patientRepository
                .findByEmail(request.getEmail()).orElse(null);

        if (patient != null) {
            if (!patient.isEmailVerified()) {
                throw new RuntimeException("EMAIL_NOT_VERIFIED");
            }

            try {
                authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                                request.getEmail(), request.getPassword())
                );
            } catch (Exception e) {
                throw new RuntimeException("Invalid email or password");
            }

            String token = jwtUtil.generateToken(
                    patient.getEmail(), patient.getRole());
            return new AuthResponse(
                    patient.getId(), token, patient.getRole(),
                    patient.getName(), patient.getEmail());
        }

        Doctor doctor = doctorRepository
                .findByEmail(request.getEmail()).orElse(null);

        if (doctor != null) {
            if (doctor.getPassword() == null) {
                throw new RuntimeException(
                        "Doctor account not activated. Contact admin.");
            }

            try {
                authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                                request.getEmail(), request.getPassword())
                );
            } catch (Exception e) {
                throw new RuntimeException("Invalid email or password");
            }

            String token = jwtUtil.generateToken(
                    doctor.getEmail(), doctor.getRole());
            return new AuthResponse(
                    doctor.getId(), token, doctor.getRole(),
                    doctor.getName(), doctor.getEmail());
        }

        throw new RuntimeException("Invalid email or password");
    }

    // ─── 5. Forgot Password ──────────────────────────────────────────
    public String forgotPassword(String email) {
        Patient patient = patientRepository
                .findByEmail(email).orElse(null);

        if (patient == null) {
            throw new RuntimeException(
                    "No account found with this email.");
        }

        String name = patient.getName();

        otpRepository.deleteAllByEmail(email);

        String otp = generateOtp();
        PasswordResetOtp resetOtp = new PasswordResetOtp();
        resetOtp.setEmail(email);
        resetOtp.setOtp(otp);
        resetOtp.setExpiry(
                LocalDateTime.now().plusMinutes(otpExpiryMinutes));
        resetOtp.setUserType(
                patient.getRole().equals("ROLE_ADMIN")
                        ? "ADMIN" : "PATIENT");
        resetOtp.setCreatedAt(LocalDateTime.now());
        otpRepository.save(resetOtp);

        try {
            emailService.sendPasswordResetOtp(email, name, otp);
        } catch (IllegalStateException failedDelivery) {
            otpRepository.delete(resetOtp);
            throw failedDelivery;
        }

        return "Password reset OTP sent to your email.";
    }

    // ─── 6. Reset Password ───────────────────────────────────────────
    public String resetPassword(
            String email, String otp, String newPassword) {

        PasswordResetOtp resetOtp = otpRepository
                .findTopByEmailOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new RuntimeException(
                        "No OTP request found. Please request again."));

        if (resetOtp.isUsed()) {
            throw new RuntimeException(
                    "OTP already used. Please request a new one.");
        }

        if (LocalDateTime.now().isAfter(resetOtp.getExpiry())) {
            throw new RuntimeException(
                    "OTP has expired. Please request a new one.");
        }

        if (!resetOtp.getOtp().equals(otp)) {
            throw new RuntimeException(
                    "Invalid OTP. Please try again.");
        }

        Patient patient = patientRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException(
                        "Account not found"));

        patient.setPassword(passwordEncoder.encode(newPassword));
        patientRepository.save(patient);

        resetOtp.setUsed(true);
        otpRepository.save(resetOtp);
        otpRepository.deleteAllByEmail(email);

        return "Password reset successful. " +
                "Please login with your new password.";
    }
}
