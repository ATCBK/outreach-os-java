package com.outreach.mapper;

import com.outreach.entity.EmailRecord;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface EmailRecordMapper {
    EmailRecord selectById(@Param("id") int id);
    List<EmailRecord> listByIds(@Param("ids") List<Integer> ids);
    List<EmailRecord> listAll();
    int insert(EmailRecord record);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int deleteById(@Param("id") int id);
    int deleteByContactId(@Param("contactId") int contactId);
    int clearTemplate(@Param("templateId") int templateId);
    int clearCampaign(@Param("campaignId") int campaignId);
    int clearResume(@Param("resumeId") int resumeId);

    long countFiltered(@Param("status") String status, @Param("contactId") Integer contactId,
                       @Param("campaignId") Integer campaignId, @Param("includeDemo") boolean includeDemo,
                       @Param("q") String q, @Param("contactIds") List<Integer> contactIds,
                       @Param("delivery") String delivery, @Param("reply") String reply,
                       @Param("isFollowUp") Integer isFollowUp);
    List<EmailRecord> listFiltered(@Param("status") String status, @Param("contactId") Integer contactId,
                                   @Param("campaignId") Integer campaignId, @Param("includeDemo") boolean includeDemo,
                                   @Param("q") String q, @Param("contactIds") List<Integer> contactIds,
                                   @Param("delivery") String delivery, @Param("reply") String reply,
                                   @Param("isFollowUp") Integer isFollowUp,
                                   @Param("offset") int offset, @Param("limit") int limit);

    List<EmailRecord> listRecent(@Param("limit") int limit, @Param("isDemo") Integer isDemo);
    List<EmailRecord> listRecentCreated(@Param("limit") int limit);
    List<EmailRecord> listFollowUpDue(@Param("statuses") List<String> statuses, @Param("cutoff") LocalDateTime cutoff,
                                      @Param("limit") int limit, @Param("isDemo") Integer isDemo);
    List<EmailRecord> listCampaignRecords(@Param("campaignId") int campaignId);
    long countByCampaign(@Param("campaignId") int campaignId, @Param("status") String status);
    List<EmailRecord> listByCampaignPaged(@Param("campaignId") int campaignId, @Param("status") String status, @Param("offset") int offset, @Param("limit") int limit);
    List<EmailRecord> listByCampaignAndStatus(@Param("campaignId") int campaignId, @Param("status") String status);

    long countNonDemo();
    long countAllRows();
    List<Map<String, Object>> countByStatus();
    long countAiEnhanced();
    long countPositiveFeedback();
    long countSentEver();
    long countRepliedEver();
    long countDraft();
    long countInStatusesAndSent(@Param("statuses") List<String> statuses, @Param("sentNotNull") boolean sentNotNull);
    long countFollowUpsDue(@Param("statuses") List<String> statuses, @Param("cutoff") LocalDateTime cutoff,
                           @Param("isDemo") Integer isDemo);
    long countCampaignSentToday(@Param("campaignId") int campaignId, @Param("dayStart") LocalDateTime dayStart);
    long countGlobalSentToday(@Param("dayStart") LocalDateTime dayStart);
    List<Map<String, Object>> countCreatedByDay(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
    List<Map<String, Object>> countSentByDay(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    long countChainFollowUps(@Param("parentId") int parentId);
    long countOtherActiveOutreach(@Param("contactId") int contactId, @Param("excludeId") int excludeId,
                                  @Param("statuses") List<String> statuses);
    long countOtherReplied(@Param("contactId") int contactId, @Param("excludeId") int excludeId,
                           @Param("statuses") List<String> statuses);
    long countChainLive(@Param("recordId") int recordId, @Param("parentId") Integer parentId,
                        @Param("statuses") List<String> statuses);
    Integer selectFirstQueuedByCampaign(@Param("campaignId") int campaignId);
    long countCampaignByStatuses(@Param("campaignId") int campaignId, @Param("statuses") List<String> statuses);
    List<EmailRecord> listNoReplyCandidates(@Param("campaignId") Integer campaignId,
                                            @Param("statuses") List<String> statuses,
                                            @Param("limit") int limit);
    List<Map<String, Object>> countByCampaignStatus(@Param("campaignId") int campaignId);
    List<Map<String, Object>> countByCampaignAndTemplate(@Param("campaignId") int campaignId,
                                                         @Param("statuses") List<String> statuses,
                                                         @Param("repliedStatuses") List<String> repliedStatuses);
    long countByTemplateAndStatuses(@Param("templateId") int templateId, @Param("statuses") List<String> statuses);
    long countRepliedByTemplate(@Param("templateId") int templateId,
                                @Param("statuses") List<String> statuses,
                                @Param("repliedStatuses") List<String> repliedStatuses);
    long countStuckSending(@Param("status") String status);
    int clearTemplateRefs(@Param("templateId") int templateId);
    List<EmailRecord> listStuckSending();
    List<Map<String, Object>> countByTemplateStatuses(@Param("templateIds") List<Integer> templateIds);
    List<EmailRecord> listByContact(@Param("contactId") int contactId);
    int deleteByCampaign(@Param("campaignId") int campaignId);
    int updateStatusByCampaign(@Param("campaignId") int campaignId, @Param("fromStatus") String fromStatus, @Param("toStatus") String toStatus);
}
