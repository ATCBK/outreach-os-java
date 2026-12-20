package com.outreach.mapper;

import com.outreach.entity.Contact;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface ContactMapper {
    long countFiltered(@Param("category") String category, @Param("company") String company,
                       @Param("search") String search, @Param("includeDemo") boolean includeDemo);
    List<Contact> listFiltered(@Param("category") String category, @Param("company") String company,
                               @Param("search") String search, @Param("includeDemo") boolean includeDemo,
                               @Param("offset") int offset, @Param("limit") int limit);
    List<Contact> listRecent(@Param("limit") int limit, @Param("isDemo") Integer isDemo);
    List<Contact> listAll(@Param("isDemo") Integer isDemo);
    List<Contact> listByIds(@Param("ids") List<Integer> ids);
    Contact selectById(@Param("id") int id);
    Contact selectByEmailLower(@Param("email") String email);
    Contact selectByEmailLowerExclude(@Param("email") String email, @Param("excludeId") int excludeId);
    int insert(Contact contact);
    int updateSelective(@Param("id") int id, @Param("fields") Map<String, Object> fields);
    int updateFields(Contact contact);
    int deleteById(@Param("id") int id);
    int clearCompany(@Param("companyId") int companyId);
    List<Map<String, Object>> duplicateEmails();
    List<Contact> listByEmailLower(@Param("email") String email);
    long countNonDemo();
    List<Map<String, Object>> countByCategory();
    List<Map<String, Object>> topCompanies();
    long countDistinctCompanies();
    long countAllDistinctCompanies();
    int countAllRows();
    List<Contact> listRecentForActivity(@Param("limit") int limit);
    List<Integer> searchIds(@Param("search") String search);
    List<Contact> listAllRows();
    int updateCompanyId(@Param("id") int id, @Param("companyId") int companyId);
    int updateLastContacted(@Param("id") int id, @Param("lastContactedAt") java.time.LocalDateTime lastContactedAt);
    int moveEmailRecords(@Param("fromId") int fromId, @Param("toId") int toId);
}
