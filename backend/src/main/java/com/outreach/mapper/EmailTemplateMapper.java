package com.outreach.mapper;

import com.outreach.entity.EmailTemplate;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface EmailTemplateMapper {
    List<EmailTemplate> listFiltered(@Param("strategyType") String strategyType,
                                     @Param("isActive") Boolean isActive,
                                     @Param("templateType") String templateType);
    List<EmailTemplate> listAll();
    EmailTemplate selectById(@Param("id") int id);
    EmailTemplate selectByName(@Param("name") String name);
    EmailTemplate selectByStrategyActive(@Param("strategy") String strategy);
    EmailTemplate selectFollowUpTemplate(@Param("templateId") Integer templateId);
    List<EmailTemplate> listByType(@Param("templateType") String templateType);
    int insert(EmailTemplate template);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int deleteById(@Param("id") int id);
    int incrementUsage(@Param("id") int id);
    int countAll();
    int countInitial();
    List<Map<String, Object>> countByStrategy();
}
