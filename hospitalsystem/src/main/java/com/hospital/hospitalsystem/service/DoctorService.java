package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.dto.DoctorResponse;
import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.Hospital;
import com.hospital.hospitalsystem.repository.AppointmentRepository;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.HospitalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DoctorService {

    private final ClinicSchedule schedule;
    private final DoctorRepository doctorRepository;
    private final HospitalRepository hospitalRepository;
    private final AppointmentRepository appointmentRepository;

    public void deleteDoctor(String id) {
        if (appointmentRepository.existsByDoctorId(id))
            throw new IllegalStateException("This doctor has appointment records and cannot be deleted.");
        doctorRepository.deleteById(id);
    }

    public List<DoctorResponse> getAllDoctors() {
        return toResponses(doctorRepository.findAll());
    }

    public List<DoctorResponse> getDoctorsBySpecialization(String specialization) {
        return toResponses(doctorRepository.findBySpecialization(specialization));
    }

    public List<DoctorResponse> search(String keyword) {
        return toResponses(doctorRepository.searchByNameOrSpecialization(keyword));
    }

    public DoctorResponse getDoctorById(String id) {
        return doctorRepository.findById(id)
                .map(doctor -> toResponses(List.of(doctor)).getFirst())
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
    }

    /**
     * Return time slots for a doctor on a date, marking which are already booked.
     */
    public List<String> getAvailableSlots(String doctorId, String date) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        List<String> bookedTimes = appointmentRepository
                .findByDoctorIdAndAppointmentDate(doctorId, date)
                .stream()
                .filter(a -> !a.getStatus().equals("CANCELLED"))
                .map(a -> a.getAppointmentTime())
                .collect(Collectors.toList());

        if (doctor.getAvailableTimeSlots() == null) return List.of();

        return doctor.getAvailableTimeSlots().stream()
                .filter(slot -> schedule.isOpen(doctor, date, slot) && !bookedTimes.contains(slot))
                .collect(Collectors.toList());
    }

    private List<DoctorResponse> toResponses(List<Doctor> doctors) {
        var ids = doctors.stream().map(Doctor::getHospitalId).filter(Objects::nonNull).collect(Collectors.toSet());
        var hospitals = hospitalRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Hospital::getId, h -> h));
        return doctors.stream().map(d -> toResponse(d, hospitals.get(d.getHospitalId()))).toList();
    }

    private DoctorResponse toResponse(Doctor doctor, Hospital hospital) {
        DoctorResponse r = new DoctorResponse();
        r.setId(doctor.getId());
        r.setName(doctor.getName());
        r.setSpecialization(doctor.getSpecialization());
        r.setExperience(doctor.getExperience());
        r.setAvailableDays(doctor.getAvailableDays());
        r.setAvailableTimeSlots(doctor.getAvailableTimeSlots());
        r.setWorkingHours(doctor.getWorkingHours());
        r.setHospitalId(doctor.getHospitalId());

        if (hospital != null) {
            r.setHospitalName(hospital.getName());
            r.setHospitalCity(hospital.getCity());
        }
        return r;
    }
}
