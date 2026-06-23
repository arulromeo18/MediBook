package com.hospital.hospitalsystem.controller;

import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.Patient;
import com.hospital.hospitalsystem.service.AdminService;
import com.hospital.hospitalsystem.service.AppointmentService;
import com.hospital.hospitalsystem.service.DoctorService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final AppointmentService appointmentService;
    private final DoctorService doctorService;

    // ─── Dashboard Stats ─────────────────────────────────────────────
    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Long>> getDashboard() {
        return ResponseEntity.ok(adminService.getDashboardStats());
    }

    // ─── Get All Patients ────────────────────────────────────────────
    @GetMapping("/patients")
    public ResponseEntity<List<Patient>> getPatients() {
        return ResponseEntity.ok(adminService.getAllPatients());
    }

    // ─── Get All Appointments ────────────────────────────────────────
    @GetMapping("/appointments")
    public ResponseEntity<?> getAllAppointments() {
        return ResponseEntity.ok(appointmentService.getAllAppointments());
    }

    // ─── Create Doctor With Credentials (NEW) ────────────────────────
    @PostMapping("/doctors")
    public ResponseEntity<?> createDoctor(@RequestBody Doctor doctor) {
        try {
            Doctor saved = adminService.createDoctorWithCredentials(doctor);
            return ResponseEntity.ok(saved);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Update Doctor By Admin (NEW) ────────────────────────────────
    @PutMapping("/doctors/{id}")
    public ResponseEntity<?> updateDoctor(@PathVariable String id,
                                          @RequestBody Map<String, Object> updates) {
        try {
            Doctor updated = adminService.updateDoctorByAdmin(id, updates);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Delete Doctor (NEW) ─────────────────────────────────────────
    @DeleteMapping("/doctors/{id}")
    public ResponseEntity<?> deleteDoctor(@PathVariable String id) {
        try {
            doctorService.deleteDoctor(id);
            return ResponseEntity.ok(Map.of("message", "Doctor deleted successfully"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // ─── Get All Doctors (NEW) ───────────────────────────────────────
    @GetMapping("/doctors")
    public ResponseEntity<?> getAllDoctors() {
        try {
            return ResponseEntity.ok(doctorService.getAllDoctors());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}