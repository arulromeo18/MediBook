package com.hospital.hospitalsystem.repository;

import com.hospital.hospitalsystem.model.PasswordResetOtp;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface PasswordResetOtpRepository extends MongoRepository<PasswordResetOtp, String> {

    // Find the latest OTP for an email
    Optional<PasswordResetOtp> findTopByEmailOrderByCreatedAtDesc(String email);

    // Delete all OTPs for an email (cleanup after reset)
    void deleteAllByEmail(String email);
}