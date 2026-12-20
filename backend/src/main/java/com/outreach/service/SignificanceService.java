package com.outreach.service;

import com.outreach.entity.Campaign;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/significance.py: two-proportion z-test on reply rate. */
@Service
@RequiredArgsConstructor
public class SignificanceService {
    private static final List<String> REPLIED_STATUSES = List.of("replied", "interview", "rejected");
    private static final List<String> REACHED = List.of(
            "sent", "delivered", "undelivered", "bounced", "replied", "interview", "rejected");

    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;

    private static double normalCdf(double z) {
        return 0.5 * (1.0 + erf(z / Math.sqrt(2.0)));
    }

    /** Abramowitz-Stegun approximation of erf (matches Python math.erf closely). */
    private static double erf(double x) {
        double t = 1.0 / (1.0 + 0.3275911 * Math.abs(x));
        double y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
        return x >= 0 ? y : -y;
    }

    public static double[] twoProportionZ(long x1, long n1, long x2, long n2) {
        if (n1 <= 0 || n2 <= 0) return new double[]{0.0, 1.0};
        double p1 = (double) x1 / n1;
        double p2 = (double) x2 / n2;
        double pooled = (double) (x1 + x2) / (n1 + n2);
        double variance = pooled * (1.0 - pooled) * (1.0 / n1 + 1.0 / n2);
        if (variance <= 0) return new double[]{0.0, 1.0};
        double z = (p1 - p2) / Math.sqrt(variance);
        double pValue = 2.0 * (1.0 - normalCdf(Math.abs(z)));
        return new double[]{z, Math.min(1.0, Math.max(0.0, pValue))};
    }

    public Map<String, Object> evaluate(Campaign campaign, List<Integer> templateIds, double alpha) {
        Map<Integer, long[]> buckets = new LinkedHashMap<>();
        for (Integer tid : templateIds) buckets.put(tid, new long[]{0, 0});
        Map<Integer, String> names = new LinkedHashMap<>();
        for (EmailTemplate t : templateMapper.listAll()) {
            if (buckets.containsKey(t.getId())) names.put(t.getId(), t.getName());
        }
        for (EmailRecord r : recordMapper.listCampaignRecords(campaign.getId())) {
            Integer tid = r.getTemplateId();
            if (tid == null || !buckets.containsKey(tid)) continue;
            long[] b = buckets.get(tid);
            if (REACHED.contains(r.statusValue())) b[0]++;
            if (REPLIED_STATUSES.contains(r.statusValue())) b[1]++;
        }

        List<Map<String, Object>> variants = new ArrayList<>();
        for (Map.Entry<Integer, long[]> e : buckets.entrySet()) {
            long sent = e.getValue()[0], replied = e.getValue()[1];
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("template_id", e.getKey());
            v.put("name", names.getOrDefault(e.getKey(), "模板 " + e.getKey()));
            v.put("sent", sent);
            v.put("replied", replied);
            v.put("reply_rate", sent > 0 ? round2(replied * 100.0 / sent) : 0.0);
            variants.add(v);
        }
        variants.sort((a, b) -> {
            int cmp = Long.compare(((Number) b.get("sent")).longValue(), ((Number) a.get("sent")).longValue());
            if (cmp != 0) return cmp;
            return Integer.compare(((Number) a.get("template_id")).intValue(), ((Number) b.get("template_id")).intValue());
        });
        long totalSent = 0, totalReplied = 0;
        for (Map<String, Object> v : variants) {
            totalSent += ((Number) v.get("sent")).longValue();
            totalReplied += ((Number) v.get("replied")).longValue();
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("alpha", alpha);
        result.put("total_sent", totalSent);
        result.put("total_replied", totalReplied);
        result.put("variants", variants);
        result.put("z", null);
        result.put("p_value", null);
        result.put("significant", null);
        result.put("leader", null);
        result.put("message", "");

        if (variants.size() < 2) {
            result.put("message", "需要至少两个模板变体才能做显著性检验");
            return result;
        }
        Map<String, Object> first = variants.get(0), second = variants.get(1);
        long n1 = ((Number) first.get("sent")).longValue(), n2 = ((Number) second.get("sent")).longValue();
        if (n1 == 0 || n2 == 0) {
            result.put("message", "两个变体都至少需要 1 封已发送邮件");
            return result;
        }
        double[] zp = twoProportionZ(
                ((Number) first.get("replied")).longValue(), n1,
                ((Number) second.get("replied")).longValue(), n2);
        double z = zp[0], pValue = zp[1];
        Map<String, Object> leader = ((Number) first.get("reply_rate")).doubleValue() >= ((Number) second.get("reply_rate")).doubleValue()
                ? first : second;
        boolean significant = pValue < alpha;
        result.put("z", Math.round(z * 10000.0) / 10000.0);
        result.put("p_value", Math.round(pValue * 10000.0) / 10000.0);
        result.put("significant", significant);
        result.put("leader", leader);
        if (significant) {
            result.put("message", "「" + leader.get("name") + "」的回复率显著更高（p=" + String.format("%.4f", pValue) + " < α=" + alpha + "）");
        } else {
            result.put("message", "当前样本不足以判定差异显著（p=" + String.format("%.4f", pValue) + " ≥ α=" + alpha + "），建议继续积累样本");
        }
        return result;
    }

    private static double round2(double v) { return Math.round(v * 100.0) / 100.0; }
}
