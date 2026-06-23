package com.hospital.hospitalsystem.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "password_reset_otps")
public class PasswordResetOtp {

    @Id
    private String id;

    // Email of the user requesting reset
    @Indexed
    private String email;

    // The OTP code (6 digits)
    private String otp;

    // When this OTP expires
    private LocalDateTime expiry;

    // Which user type: PATIENT, DOCTOR, ADMIN
    private String userType;

    // Whether this OTP has been used already
    private boolean used = false;

    // Auto-delete from MongoDB after expiry (TTL index)
    @Indexed(expireAfterSeconds = 600)
    private LocalDateTime createdAt = LocalDateTime.now();
}