package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.model.Hospital;
import com.hospital.hospitalsystem.repository.HospitalRepository;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.AppointmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class HospitalService {

    private final HospitalRepository hospitalRepository;
    private final DoctorRepository doctors;
    private final AppointmentRepository appointments;

    public List<Hospital> getAll() {
        return hospitalRepository.findAll();
    }

    public Hospital getById(String id) {
        return hospitalRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Hospital not found"));
    }

    public Hospital save(Hospital hospital) {
        if (hospital.getName() == null || hospital.getName().isBlank()
                || hospital.getCity() == null || hospital.getCity().isBlank())
            throw new IllegalArgumentException("Hospital name and city are required.");
        if (hospital.getId() != null && !hospitalRepository.existsById(hospital.getId()))
            throw new IllegalArgumentException("Hospital not found.");
        return hospitalRepository.save(hospital);
    }

    public void delete(String id) {
        if (!doctors.findByHospitalId(id).isEmpty() || appointments.existsByHospitalId(id))
            throw new IllegalStateException("This hospital has doctors or appointments and cannot be deleted.");
        hospitalRepository.deleteById(id);
    }

    public List<Hospital> search(String keyword) {
        return hospitalRepository.searchByNameOrCity(keyword);
    }
}
