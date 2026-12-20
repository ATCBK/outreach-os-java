package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.entity.EmailRecord;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.service.EmailRecordService;
import com.outreach.service.EmailService;
import com.outreach.service.RecordSerializerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/emails")
@RequiredArgsConstructor
public class EmailsController {
    private final EmailService emailService;
    private final EmailRecordService recordService;
    private final RecordSerializerService serializer;
    private final EmailRecordMapper recordMapper;

    @PostMapping("/generate")
    public Map<String, Object> generate(@RequestBody Map<String, Object> req) {
        return emailService.generate(req);
    }

    @PostMapping("/records")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createRecord(@RequestBody Map<String, Object> req) {
        return emailService.createRecord(req);
    }

    @GetMapping("/records")
    public Map<String, Object> listRecords(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "20") int page_size,
            @RequestParam(required = false) String status,
            @RequestParam(name = "contact_id", required = false) Integer contact_id,
            @RequestParam(name = "campaign_id", required = false) Integer campaign_id,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String delivery,
            @RequestParam(required = false) String reply,
            @RequestParam(name = "include_demo", defaultValue = "true") boolean include_demo) {
        if (page < 1) throw ApiException.unprocessable("page must be >= 1");
        if (page_size < 1 || page_size > 100) throw ApiException.unprocessable("page_size must be 1..100");
        return emailService.listRecords(page, page_size, status, contact_id, campaign_id, q, delivery, reply, include_demo);
    }

    @GetMapping("/records/{recordId}")
    public Map<String, Object> getRecord(@PathVariable int recordId) {
        return emailService.getRecord(recordId);
    }

    @PutMapping("/records/{recordId}")
    public Map<String, Object> updateRecord(@PathVariable int recordId, @RequestBody Map<String, Object> payload) {
        return emailService.updateRecord(recordId, payload);
    }

    @PatchMapping("/records/{recordId}/delivery")
    public Map<String, Object> updateDelivery(@PathVariable int recordId, @RequestBody Map<String, Object> payload) {
        EmailRecord record = recordService.requireRecord(recordId);
        String status = payload.get("status") == null ? "" : String.valueOf(payload.get("status"));
        if (!status.equals("delivered") && !status.equals("undelivered") && !status.equals("clear")) {
            throw ApiException.unprocessable("status must be delivered/undelivered/clear");
        }
        recordService.persistDelivery(record, status);
        return serializer.item(recordMapper.selectById(recordId));
    }

    @PatchMapping("/records/{recordId}/reply")
    public Map<String, Object> updateReply(@PathVariable int recordId, @RequestBody Map<String, Object> payload) {
        EmailRecord record = recordService.requireRecord(recordId);
        String status = payload.get("status") == null ? "" : String.valueOf(payload.get("status"));
        if (!status.equals("replied") && !status.equals("interview") && !status.equals("rejected") && !status.equals("none")) {
            throw ApiException.unprocessable("status must be replied/interview/rejected/none");
        }
        recordService.persistReply(record, status);
        return serializer.item(recordMapper.selectById(recordId));
    }

    @DeleteMapping("/records/{recordId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRecord(@PathVariable int recordId) {
        emailService.deleteRecord(recordId);
    }

    @PostMapping("/records/{recordId}/mark-sent")
    public Map<String, Object> markSent(@PathVariable int recordId) {
        return emailService.markSent(recordId);
    }

    @PostMapping("/records/{recordId}/mark-followed-up")
    public Map<String, Object> markFollowedUp(@PathVariable int recordId) {
        return emailService.markFollowedUp(recordId);
    }

    @GetMapping("/stats/summary")
    public Map<String, Object> stats() {
        return emailService.stats();
    }
}
