package com.outreach.mapper;

import com.outreach.entity.Company;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface CompanyMapper {
    long countFiltered(@Param("search") String search, @Param("city") String city,
                       @Param("priority") Integer priority, @Param("hasEmail") Boolean hasEmail,
                       @Param("category") String category, @Param("includeDemo") boolean includeDemo);
    List<Company> listFiltered(@Param("search") String search, @Param("city") String city,
                               @Param("priority") Integer priority, @Param("hasEmail") Boolean hasEmail,
                               @Param("category") String category, @Param("includeDemo") boolean includeDemo,
                               @Param("offset") int offset, @Param("limit") int limit);
    Company selectById(@Param("id") int id);
    Company selectByNameLower(@Param("name") String name);
    List<Company> selectByIds(@Param("ids") List<Integer> ids);
    List<Company> selectWithoutAnalysis(@Param("limit") int limit);
    int insert(Company company);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int updateAnalysis(@Param("id") int id, @Param("analysis") String analysis, @Param("category") String category);
    int deleteById(@Param("id") int id);
    int countAll();
    List<Company> listAll();
    int updateAnalysisSelective(@Param("id") int id, @Param("analysis") String analysis, @Param("category") String category);
    int updateByMap(@Param("id") int id, @Param("fields") Map<String, Object> fields, @Param("updatedAt") java.time.LocalDateTime updatedAt);
    int countNonDemo();
    long countWithEmail();
    long countUncategorized();
    List<Map<String, Object>> countByCategory();
    List<Map<String, Object>> countByCity();
    List<Map<String, Object>> countByPriority();
}
