package com.outreach.mapper;

import com.outreach.entity.Resume;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

@Mapper
public interface ResumeMapper {
    List<Resume> list(@Param("limit") Integer limit);
    List<Resume> listAll();
    Resume selectById(@Param("id") int id);
    int insert(Resume resume);
    int updateById(Resume resume);
    int deleteById(@Param("id") int id);
    int countNonDemo();
    List<Resume> listRecent(@Param("limit") int limit, @Param("isDemo") Integer isDemo);
}
