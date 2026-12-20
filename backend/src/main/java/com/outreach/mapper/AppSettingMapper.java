package com.outreach.mapper;

import com.outreach.entity.AppSetting;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface AppSettingMapper {
    AppSetting selectByKey(@Param("key") String key);
    int insert(AppSetting setting);
    int updateValue(@Param("key") String key, @Param("value") String value, @Param("updatedAt") java.time.LocalDateTime updatedAt);
}
