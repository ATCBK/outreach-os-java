package com.outreach.mapper;

import com.outreach.entity.Profile;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface ProfileMapper {
    Profile selectById(@Param("id") int id);
    int insert(Profile profile);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
}
