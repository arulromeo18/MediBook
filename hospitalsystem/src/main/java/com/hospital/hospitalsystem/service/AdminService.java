package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.Patient;
import com.hospital.hospitalsystem.repository.AppointmentRepository;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.HospitalRepository;
import com.hospital.hospitalsystem.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final AppointmentRepository appointmentRepository;
    private final HospitalRepository hospitalRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    // ─── Dashboard Stats ─────────────────────────────────────────────
    public Map<String, Long> getDashboardStats() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("totalPatients", patientRepository.count());
        stats.put("totalDoctors", doctorRepository.count());
        stats.put("totalAppointments", appointmentRepository.count());
        stats.put("totalHospitals", hospitalRepository.count());
        stats.put("pendingAppointments", appointmentRepository.findAll().stream()
                .filter(a -> "PENDING".equals(a.getStatus())).count());
        stats.put("confirmedAppointments", appointmentRepository.findAll().stream()
                .filter(a -> "CONFIRMED".equals(a.getStatus())).count());
        stats.put("completedAppointments", appointmentRepository.findAll().stream()
                .filter(a -> "COMPLETED".equals(a.getStatus())).count());
        return stats;
    }

    // ─── Get All Patients ────────────────────────────────────────────
    public List<Patient> getAllPatients() {
        return patientRepository.findAll();
    }

    // ─── Create Doctor With Credentials ──────────────────────────────
    public List<Doctor> listDoctors() {
        return doctorRepository.findAll();
    }

    private void validateDoctor(Doctor doctor) {
        if (doctor.getName() == null || doctor.getName().isBlank() || doctor.getSpecialization() == null
                || doctor.getSpecialization().isBlank() || doctor.getExperience() < 0)
            throw new IllegalArgumentException("Check the doctor's name, specialization and experience.");
        if (doctor.getEmail() != null && (doctor.getPassword() == null || doctor.getPassword().isBlank()))
            throw new IllegalArgumentException("Set a password to activate doctor login.");
        if (doctor.getAvailableDays() != null && doctor.getAvailableDays().stream().anyMatch(d ->
                d == null || !d.matches("(?i)Mon(day)?|Tue(sday)?|Wed(nesday)?|Thu(rsday)?|Fri(day)?|Sat(urday)?|Sun(day)?")))
            throw new IllegalArgumentException("Use day names such as Mon or Monday.");
        if (doctor.getEmail() != null && patientRepository.existsByEmail(doctor.getEmail()))
            throw new IllegalArgumentException("Email already used by a patient.");
        if (doctor.getAvailableTimeSlots() == null || doctor.getAvailableTimeSlots().isEmpty()
                || doctor.getAvailableTimeSlots().stream().anyMatch(t -> t == null || !t.matches("([01][0-9]|2[0-3]):[0-5][0-9]")))
            throw new IllegalArgumentException("Enter time slots in HH:mm format.");
        if (doctor.getHospitalId() != null && !hospitalRepository.existsById(doctor.getHospitalId()))
            throw new IllegalArgumentException("Choose an existing hospital.");
    }

    public Doctor createDoctorWithCredentials(Doctor doctor) {
        if (doctor.getEmail() != null &&
                doctorRepository.existsByEmail(doctor.getEmail())) {
            throw new RuntimeException("Email already in use by another doctor.");
        }

        if (doctor.getPassword() != null && !doctor.getPassword().isEmpty()) {
            if (doctor.getPassword().length() < 6) throw new IllegalArgumentException("Use at least 6 characters.");
            doctor.setPassword(passwordEncoder.encode(doctor.getPassword()));
        }

        validateDoctor(doctor);
        doctor.setId(null);
        doctor.setRole("ROLE_DOCTOR");
        Doctor saved = doctorRepository.save(doctor);

        if (doctor.getEmail() != null && !doctor.getEmail().isEmpty()) {
            emailService.sendDoctorAccountCreated(doctor.getEmail(), doctor.getName());
        }

        return saved;
    }

    // ─── Update Doctor By Admin ───────────────────────────────────────
    public Doctor updateDoctorByAdmin(String id, Map<String, Object> updates) {
        Doctor doctor = doctorRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        if (updates.containsKey("name")) {
            doctor.setName((String) updates.get("name"));
        }

        if (updates.containsKey("specialization")) {
            doctor.setSpecialization((String) updates.get("specialization"));
        }

        if (updates.containsKey("experience")) {
            Object exp = updates.get("experience");
            if (exp instanceof Integer) {
                doctor.setExperience((Integer) exp);
            } else if (exp instanceof String) {
                doctor.setExperience(Integer.parseInt((String) exp));
            }
        }

        if (updates.containsKey("availableDays")) {
            Object days = updates.get("availableDays");
            if (days instanceof List) {
                List<String> dayList = new ArrayList<>();
                for (Object d : (List<?>) days) {
                    dayList.add(d.toString());
                }
                doctor.setAvailableDays(dayList);
            }
        }

        if (updates.containsKey("availableTimeSlots")) {
            Object slots = updates.get("availableTimeSlots");
            if (slots instanceof List) {
                List<String> slotList = new ArrayList<>();
                for (Object s : (List<?>) slots) {
                    slotList.add(s.toString());
                }
                doctor.setAvailableTimeSlots(slotList);
            }
        }

        if (updates.containsKey("workingHours")) {
            doctor.setWorkingHours((String) updates.get("workingHours"));
        }

        if (updates.containsKey("hospitalId")) {
            doctor.setHospitalId((String) updates.get("hospitalId"));
        }

        if (updates.containsKey("email")) {
            String newEmail = (String) updates.get("email");
            if (newEmail != null && !newEmail.equals(doctor.getEmail()) &&
                    doctorRepository.existsByEmail(newEmail)) {
                throw new RuntimeException(
                        "Email already in use by another doctor.");
            }
            doctor.setEmail(newEmail);
        }

        if (updates.containsKey("password")) {
            String newPassword = (String) updates.get("password");
            if (newPassword != null && !newPassword.trim().isEmpty()) {
                if (newPassword.length() < 6) throw new IllegalArgumentException("Use at least 6 characters.");
                doctor.setPassword(passwordEncoder.encode(newPassword));
            }
        }

        validateDoctor(doctor);
        return doctorRepository.save(doctor);
    }
}
