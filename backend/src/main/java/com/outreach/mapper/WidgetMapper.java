package com.outreach.mapper;

import com.outreach.entity.Widget;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface WidgetMapper {
    List<Widget> listOrdered();
    Widget selectById(@Param("id") int id);
    Integer maxPosition();
    int insert(Widget widget);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int deleteById(@Param("id") int id);
    int updatePosition(@Param("id") int id, @Param("position") int position, @Param("updatedAt") LocalDateTime updatedAt);
}
