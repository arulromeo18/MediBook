package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.dto.AppointmentResponse;
import com.hospital.hospitalsystem.dto.BookAppointmentRequest;
import com.hospital.hospitalsystem.model.Appointment;
import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.Hospital;
import com.hospital.hospitalsystem.model.Patient;
import com.hospital.hospitalsystem.repository.AppointmentRepository;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.HospitalRepository;
import com.hospital.hospitalsystem.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final HospitalRepository hospitalRepository;
    private final PatientRepository patientRepository;
    private final EmailService emailService;

    // ─── Book Appointment ────────────────────────────────────────────
    public AppointmentResponse bookAppointment(BookAppointmentRequest req,
                                               String patientEmail) {
        // Validate doctor exists
        Doctor doctor = doctorRepository.findById(req.getDoctorId())
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        // ── Day of week validation (backend) ──────────────────────────
        if (doctor.getAvailableDays() != null && !doctor.getAvailableDays().isEmpty()) {
            LocalDate date = LocalDate.parse(req.getAppointmentDate(),
                    DateTimeFormatter.ISO_LOCAL_DATE);
            DayOfWeek dayOfWeek = date.getDayOfWeek();

            // Get short day name e.g. "Mon", "Tue"
            String dayShort = dayOfWeek.getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

            // Get full day name e.g. "Monday", "Tuesday"
            String dayFull = dayOfWeek.getDisplayName(TextStyle.FULL, Locale.ENGLISH);

            boolean isAvailable = doctor.getAvailableDays().stream()
                    .anyMatch(d -> d.equalsIgnoreCase(dayShort)
                            || d.equalsIgnoreCase(dayFull));

            if (!isAvailable) {
                throw new RuntimeException(
                        "Doctor is not available on " + dayFull +
                                ". Available days: " +
                                String.join(", ", doctor.getAvailableDays()));
            }
        }

        // ── Time slot validation ──────────────────────────────────────
        if (doctor.getAvailableTimeSlots() != null
                && !doctor.getAvailableTimeSlots().contains(req.getAppointmentTime())) {
            throw new RuntimeException(
                    "Selected time slot is not available for this doctor");
        }

        // ── Double booking check ──────────────────────────────────────
        boolean slotTaken = appointmentRepository
                .findByDoctorIdAndAppointmentDateAndAppointmentTime(
                        req.getDoctorId(),
                        req.getAppointmentDate(),
                        req.getAppointmentTime())
                .filter(a -> !a.getStatus().equals("CANCELLED"))
                .isPresent();

        if (slotTaken) {
            throw new RuntimeException(
                    "This slot is already booked. Please choose another time.");
        }

        // ── Generate daily token ──────────────────────────────────────
        int tokenNumber = generateDailyToken(req.getAppointmentDate());

        // ── Find patient ID ───────────────────────────────────────────
        String patientId = patientRepository.findByEmail(patientEmail)
                .map(Patient::getId)
                .orElse(null);

        // ── Build appointment ─────────────────────────────────────────
        Appointment appointment = new Appointment();
        appointment.setPatientId(patientId);
        appointment.setPatientName(req.getPatientName());
        appointment.setPatientAge(req.getPatientAge());
        appointment.setPatientEmail(req.getPatientEmail());
        appointment.setPatientPhone(req.getPatientPhone());
        appointment.setHealthIssue(req.getHealthIssue());
        appointment.setDoctorId(req.getDoctorId());
        appointment.setHospitalId(req.getHospitalId() != null
                ? req.getHospitalId() : doctor.getHospitalId());
        appointment.setAppointmentDate(req.getAppointmentDate());
        appointment.setAppointmentTime(req.getAppointmentTime());
        appointment.setTokenNumber(tokenNumber);
        appointment.setStatus("PENDING");
        appointment.setNewForDoctor(true);

        try {
            Appointment saved = appointmentRepository.save(appointment);
            AppointmentResponse response = toResponse(saved);

            // ── Send booking confirmation email to patient ────────────
            try {
                String hospitalName = doctor.getHospitalId() != null
                        ? hospitalRepository.findById(doctor.getHospitalId())
                        .map(h -> h.getName()).orElse("Hospital")
                        : "Hospital";

                emailService.sendBookingConfirmation(
                        req.getPatientEmail(),
                        req.getPatientName(),
                        doctor.getName(),
                        doctor.getSpecialization(),
                        hospitalName,
                        req.getAppointmentDate(),
                        req.getAppointmentTime(),
                        tokenNumber
                );
            } catch (Exception e) {
                System.err.println("⚠️ Booking email failed: " + e.getMessage());
            }

            return response;

        } catch (DuplicateKeyException e) {
            throw new RuntimeException(
                    "This slot is already booked. Please choose another time.");
        }
    }

    // ─── Generate Daily Token ────────────────────────────────────────
    private synchronized int generateDailyToken(String date) {
        long count = appointmentRepository.countByAppointmentDate(date);
        return (int) (count + 1);
    }

    // ─── Get Appointments By Patient ─────────────────────────────────
    public List<AppointmentResponse> getAppointmentsByPatient(String patientId) {
        return appointmentRepository.findByPatientId(patientId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    // ─── Get Appointments By Patient Email ───────────────────────────
    public List<AppointmentResponse> getAppointmentsByPatientEmail(String email) {
        return appointmentRepository.findByPatientEmail(email)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    // ─── Get All Appointments ────────────────────────────────────────
    public List<AppointmentResponse> getAllAppointments() {
        return appointmentRepository.findAll()
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    // ─── Get Appointments By Doctor ──────────────────────────────────
    public List<AppointmentResponse> getAppointmentsByDoctor(String doctorId) {
        return appointmentRepository.findByDoctorId(doctorId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }
    // ─── Get Appointments By Doctor Email ────────────────────────────
    public List<AppointmentResponse> getAppointmentsByDoctorEmail(String email) {
        return doctorRepository.findByEmail(email)
                .map(doctor -> appointmentRepository
                        .findByDoctorId(doctor.getId())
                        .stream()
                        .map(this::toResponse)
                        .collect(Collectors.toList()))
                .orElse(List.of());
    }
    // ─── Mark Appointment Seen By Doctor (clears NEW badge) ──────────
    public void markSeenByDoctor(String appointmentId) {
        appointmentRepository.findById(appointmentId).ifPresent(a -> {
            a.setNewForDoctor(false);
            appointmentRepository.save(a);
        });
    }

    // ─── Update Status ───────────────────────────────────────────────
    public AppointmentResponse updateStatus(String id, String status) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        String oldStatus = appointment.getStatus();
        appointment.setStatus(status.toUpperCase());
        Appointment saved = appointmentRepository.save(appointment);
        AppointmentResponse response = toResponse(saved);

        // ── Send email based on new status ────────────────────────────
        try {
            Doctor doctor = doctorRepository.findById(appointment.getDoctorId())
                    .orElse(null);
            String doctorName = doctor != null ? doctor.getName() : "Doctor";
            String specialization = doctor != null ? doctor.getSpecialization() : "";
            String hospitalName = appointment.getHospitalId() != null
                    ? hospitalRepository.findById(appointment.getHospitalId())
                    .map(h -> h.getName()).orElse("Hospital")
                    : "Hospital";

            if (status.equalsIgnoreCase("COMPLETED")) {
                emailService.sendCompletionNotice(
                        appointment.getPatientEmail(),
                        appointment.getPatientName(),
                        doctorName,
                        specialization,
                        hospitalName,
                        appointment.getAppointmentDate(),
                        appointment.getAppointmentTime(),
                        appointment.getTokenNumber()
                );
            }
        } catch (Exception e) {
            System.err.println("⚠️ Status email failed: " + e.getMessage());
        }

        return response;
    }

    // ─── Cancel Appointment ──────────────────────────────────────────
    public AppointmentResponse cancelAppointment(String id) {
        Appointment appointment = appointmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        appointment.setStatus("CANCELLED");
        Appointment saved = appointmentRepository.save(appointment);
        AppointmentResponse response = toResponse(saved);

        // ── Send cancellation email to patient ────────────────────────
        try {
            Doctor doctor = doctorRepository.findById(appointment.getDoctorId())
                    .orElse(null);
            String doctorName = doctor != null ? doctor.getName() : "Doctor";
            String specialization = doctor != null ? doctor.getSpecialization() : "";
            String hospitalName = appointment.getHospitalId() != null
                    ? hospitalRepository.findById(appointment.getHospitalId())
                    .map(h -> h.getName()).orElse("Hospital")
                    : "Hospital";

            emailService.sendCancellationNotice(
                    appointment.getPatientEmail(),
                    appointment.getPatientName(),
                    doctorName,
                    specialization,
                    hospitalName,
                    appointment.getAppointmentDate(),
                    appointment.getAppointmentTime(),
                    appointment.getTokenNumber()
            );
        } catch (Exception e) {
            System.err.println("⚠️ Cancellation email failed: " + e.getMessage());
        }

        return response;
    }

    // ─── Delete Appointment ──────────────────────────────────────────
    public void deleteAppointment(String id) {
        appointmentRepository.deleteById(id);
    }

    // ─── To Response ─────────────────────────────────────────────────
    private AppointmentResponse toResponse(Appointment a) {
        AppointmentResponse r = new AppointmentResponse();
        r.setId(a.getId());
        r.setPatientId(a.getPatientId());
        r.setPatientName(a.getPatientName());
        r.setPatientAge(a.getPatientAge());
        r.setPatientEmail(a.getPatientEmail());
        r.setPatientPhone(a.getPatientPhone());
        r.setHealthIssue(a.getHealthIssue());
        r.setDoctorId(a.getDoctorId());
        r.setHospitalId(a.getHospitalId());
        r.setAppointmentDate(a.getAppointmentDate());
        r.setAppointmentTime(a.getAppointmentTime());
        r.setTokenNumber(a.getTokenNumber());
        r.setStatus(a.getStatus());
        r.setNewForDoctor(a.isNewForDoctor());
        r.setCreatedAt(a.getCreatedAt());
        r.setUpdatedAt(a.getUpdatedAt());

        if (a.getDoctorId() != null) {
            doctorRepository.findById(a.getDoctorId()).ifPresent(d -> {
                r.setDoctorName(d.getName());
                r.setDoctorSpecialization(d.getSpecialization());
            });
        }
        if (a.getHospitalId() != null) {
            hospitalRepository.findById(a.getHospitalId()).ifPresent(h -> {
                r.setHospitalName(h.getName());
                r.setHospitalCity(h.getCity());
            });
        }
        return r;
    }
}