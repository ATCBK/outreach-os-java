package com.outreach.mapper;

import com.outreach.entity.AutomationRule;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface AutomationRuleMapper {
    List<AutomationRule> listAll();
    AutomationRule selectById(@Param("id") int id);
    AutomationRule selectByTypeAndScope(@Param("ruleType") String ruleType, @Param("scope") String scope);
    int insert(AutomationRule rule);
    int updateById(AutomationRule rule);
    int deleteById(@Param("id") int id);
    List<String> listGlobalRuleTypes();
    int countByTypeAndScope(@Param("ruleType") String ruleType, @Param("scope") String scope);
    LocalDateTime maxUpdatedAt();
    Integer countRows();
}
