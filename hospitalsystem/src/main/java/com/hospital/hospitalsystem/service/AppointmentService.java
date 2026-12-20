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

import java.util.List;
import java.util.Set;
import org.bson.Document;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import com.mongodb.client.model.ReturnDocument;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.data.mongodb.core.query.Query;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final ClinicSchedule schedule;
    private final MongoTemplate mongo;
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

        if (!schedule.isOpen(doctor, req.getAppointmentDate(), req.getAppointmentTime()))
            throw new IllegalArgumentException("Choose a future time on one of the doctor's working days.");
        if (doctor.getAvailableTimeSlots() == null
                || !doctor.getAvailableTimeSlots().contains(req.getAppointmentTime()))
            throw new IllegalArgumentException("Select an available time slot.");
        if (!patientEmail.equalsIgnoreCase(req.getPatientEmail()))
            throw new IllegalArgumentException("Use your signed-in email address.");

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
        appointment.setPatientEmail(patientEmail);
        appointment.setPatientPhone(req.getPatientPhone());
        appointment.setHealthIssue(req.getHealthIssue());
        appointment.setDoctorId(req.getDoctorId());
        appointment.setHospitalId(doctor.getHospitalId());
        appointment.setAppointmentDate(req.getAppointmentDate());
        appointment.setAppointmentTime(req.getAppointmentTime());
        appointment.setTokenNumber(tokenNumber);
        appointment.setStatus("PENDING");
        appointment.setNewForDoctor(true);

        try {
            Appointment saved = appointmentRepository.save(appointment);
            AppointmentResponse response = toResponse(saved);

            // ── Send pending status to patient ────────────
            try {
                String hospitalName = doctor.getHospitalId() != null
                        ? hospitalRepository.findById(doctor.getHospitalId())
                        .map(h -> h.getName()).orElse("Hospital")
                        : "Hospital";

                emailService.sendBookingRequest(
                        patientEmail,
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
    private int generateDailyToken(String date) {
        // Start above imported tokens. MongoDB serializes increments across JVMs, even on standalone servers.
        var latest = mongo.getCollection("appointments").find(new Document("appointmentDate", date))
                .sort(new Document("tokenNumber", -1)).first();
        int floor = latest == null ? 0 : latest.getInteger("tokenNumber", 0);
        var counter = mongo.getCollection("daily_tokens");
        var key = new Document("_id", date);
        var bump = List.of(new Document("$set", new Document("value",
                new Document("$add", List.of(new Document("$max", List.of("$value",floor)), 1)))));
        var options = new FindOneAndUpdateOptions().upsert(true).returnDocument(ReturnDocument.AFTER);
        return counter.findOneAndUpdate(key, bump, options).getInteger("value");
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
        mongo.updateFirst(Query.query(Criteria.where("id").is(appointmentId)),
                Update.update("isNewForDoctor", false), Appointment.class);
    }

    public boolean belongsTo(String id, String email, boolean doctor) {
        return appointmentRepository.findById(id).map(a -> doctor
                ? doctorRepository.findByEmail(email).map(d -> d.getId().equals(a.getDoctorId())).orElse(false)
                : email.equals(a.getPatientEmail())).orElse(false);
    }

    private Appointment transition(String id, String next) {
        var allowed = "CONFIRMED".equals(next) ? List.of("PENDING") : List.of("PENDING", "CONFIRMED");
        var query = Query.query(Criteria.where("id").is(id).and("status").in(allowed));
        var change = Update.update("status", next).currentDate("updatedAt");
        Appointment result = mongo.findAndModify(query, change, FindAndModifyOptions.options().returnNew(true),
                Appointment.class);
        if (result == null) throw new IllegalStateException("This appointment cannot be updated. Refresh to check its status.");
        return result;
    }

    // ─── Update Status ───────────────────────────────────────────────
    public AppointmentResponse updateStatus(String id, String status) {
        if ("CANCELLED".equals(status)) return cancelAppointment(id);
        if (status == null || !Set.of("CONFIRMED","COMPLETED").contains(status))
            throw new IllegalArgumentException("Invalid appointment status.");
        Appointment appointment = transition(id, status);
        AppointmentResponse response = toResponse(appointment);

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

            if ("CONFIRMED".equals(status)) {
                emailService.sendBookingConfirmation(appointment.getPatientEmail(), appointment.getPatientName(),
                        doctorName, specialization, hospitalName, appointment.getAppointmentDate(),
                        appointment.getAppointmentTime(), appointment.getTokenNumber());
            } else if ("COMPLETED".equals(status)) {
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
        Appointment appointment = transition(id, "CANCELLED");
        AppointmentResponse response = toResponse(appointment);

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
