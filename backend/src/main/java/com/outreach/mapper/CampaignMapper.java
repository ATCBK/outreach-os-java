package com.outreach.mapper;

import com.outreach.entity.Campaign;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface CampaignMapper {
    List<Campaign> listAll();
    List<Campaign> listByCreatedDesc();
    Campaign selectById(@Param("id") int id);
    List<Campaign> listByStatus(@Param("status") String status);
    List<Integer> listAllIds();
    int insert(Campaign campaign);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int deleteById(@Param("id") int id);
    int clearResume(@Param("resumeId") int resumeId);
    long countCampaign();
    int updatePrepared(@Param("id") int id, @Param("status") String status);
}
