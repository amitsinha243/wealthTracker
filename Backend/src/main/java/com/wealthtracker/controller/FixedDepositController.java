package com.wealthtracker.controller;

import com.wealthtracker.model.FixedDeposit;
import com.wealthtracker.repository.FixedDepositRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/fixed-deposits")
public class FixedDepositController {

    private static final Logger logger = LoggerFactory.getLogger(FixedDepositController.class);

    private final FixedDepositRepository fixedDepositRepository;

    public FixedDepositController(FixedDepositRepository fixedDepositRepository) {
        this.fixedDepositRepository = fixedDepositRepository;
    }

    @GetMapping
    public ResponseEntity<List<FixedDeposit>> getAll(Authentication auth) {
        String userId = (String) auth.getPrincipal();
        List<FixedDeposit> deposits = fixedDepositRepository.findByUserId(userId);
        // Automatic monthly RD expense/deduction processing is disabled.
        return ResponseEntity.ok(deposits);
    }

    @PostMapping
    public ResponseEntity<FixedDeposit> create(@RequestBody FixedDeposit deposit, Authentication auth) {
        String userId = (String) auth.getPrincipal();
        logger.debug("Creating deposit for user: {}", userId);
        deposit.setUserId(userId);
        deposit.setUpdatedAt(LocalDate.now());

        // Automatic first-month RD expense/deduction processing is disabled.
        logger.info("New deposit created: {} (Type: {})", deposit.getBankName(), deposit.getDepositType());
        return ResponseEntity.ok(fixedDepositRepository.save(deposit));
    }


    @PutMapping("/{id}")
    public ResponseEntity<FixedDeposit> update(@PathVariable String id, @RequestBody FixedDeposit deposit,
            Authentication auth) {
        String userId = (String) auth.getPrincipal();

        FixedDeposit existingDeposit = fixedDepositRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Fixed deposit not found"));

        if (!existingDeposit.getUserId().equals(userId)) {
            return ResponseEntity.status(403).build();
        }

        existingDeposit.setBankName(deposit.getBankName());
        existingDeposit.setAmount(deposit.getAmount());
        existingDeposit.setInterestRate(deposit.getInterestRate());
        existingDeposit.setMaturityDate(deposit.getMaturityDate());
        existingDeposit.setDepositType(deposit.getDepositType());
        existingDeposit.setStartDate(deposit.getStartDate());
        existingDeposit.setSavingsAccountId(deposit.getSavingsAccountId());
        existingDeposit.setUpdatedAt(LocalDate.now());

        return ResponseEntity.ok(fixedDepositRepository.save(existingDeposit));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id, Authentication auth) {
        String userId = (String) auth.getPrincipal();

        FixedDeposit deposit = fixedDepositRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Fixed deposit not found"));

        if (!deposit.getUserId().equals(userId)) {
            return ResponseEntity.status(403).build();
        }

        fixedDepositRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
