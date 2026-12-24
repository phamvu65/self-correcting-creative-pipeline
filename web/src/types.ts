export interface DefectItem {
  id: string;
  code: string;
  severity: 'P0' | 'P1' | 'P2' | string;
  category: string;
  message: string;
  metric_value: string;
  target_value: string;
  box: [number, number, number, number];
  source: string;
  recommended_action: string;
}

export interface ZoneContrast {
  zone: string;
  fg_hex: string;
  bg_hex: string;
  ratio: number;
  passes_aa: boolean;
  passes_aaa: boolean;
  box: [number, number, number, number];
}

export interface OcrReport {
  raw_text: string;
  normalized_text?: string;
  snippet: string;
  matched_product_tokens: string[];
  expected_product_tokens: string[];
  product_token_recall: number;
  matched_copy_tokens: string[];
  expected_copy_tokens: string[];
  copy_token_recall: number;
  corrupt_hits: string[];
}

export interface ProductMatchReport {
  available: boolean;
  similarity: number;
  hsv_corr?: number;
  orb_good_matches?: number;
  orb_score?: number;
  ncc_corr?: number;
  product_token_recall?: number;
  note?: string;
}

export interface AuditPayload {
  composite_score: number;
  verdict: 'PASS' | 'WARN' | 'FAIL' | 'ESCALATE' | string;
  p0_count: number;
  p1_count: number;
  p2_count: number;
  scores: {
    brand_color: number;
    contrast: number;
    safe_zone: number;
    ocr_typography: number;
    product_identity: number;
    visual_quality: number;
  };
  metrics: {
    avg_delta_e: number;
    min_wcag_ratio: number;
    danger_edge_ratio: number;
    sharpness_laplacian: number;
    artifact_ratio: number;
    product_similarity: number;
    ocr_product_recall: number;
    ocr_copy_recall: number;
  };
  extracted_palette_hex: string[];
  extracted_palette_weights: number[];
  zone_contrasts: ZoneContrast[];
  ocr_report?: OcrReport;
  product_match?: ProductMatchReport;
  defects: DefectItem[];
  vlm_notes?: string[];
  metadata: Record<string, unknown>;
}

export interface RouteDecision {
  selected_operators: string[];
  primary_operator: string;
  defect_codes: string[];
  rationale: string[];
  estimated_extra_credits: number;
  escalate_human: boolean;
}

export interface CampaignIteration {
  iteration: number;
  label: string;
  subtitle: string;
  model_used: string;
  image_url: string;
  credits_cumulative: number;
  action_taken: string;
  operators_executed: string[];
  guard: {
    accepted: boolean;
    event: string;
    label_vi?: string;
    detail?: string;
    best_iteration: number;
  };
  route_decision: RouteDecision;
  audit: AuditPayload;
}

export interface DangerRect {
  label: string;
  box: [number, number, number, number];
}

export interface CampaignCase {
  id: string;
  name: string;
  display_name: string;
  campaign_title: string;
  format: '1:1' | '9:16' | '16:9' | string;
  width: number;
  height: number;
  layout_template: string;
  is_escalation_demo: boolean;
  final_status: 'PASS' | 'ESCALATE' | 'WARN' | string;
  case_note: string;
  reference_image_url: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    neutral: string;
    cta_text: string;
    official_tokens: string[];
  };
  copy: {
    kicker: string;
    headline: string;
    subhead: string;
    cta: string;
    badge: string;
  };
  safe_zone: {
    top: number;
    bottom: number;
    left: number;
    right: number;
    platform_label: string;
    danger_rects: DangerRect[];
  };
  score_gain: number;
  best_iteration: number;
  regressions_blocked: number;
  total_extra_credits: number;
  iterations: CampaignIteration[];
}

export interface BenchmarkStrategy {
  id: string;
  label: string;
  short_label: string;
  total_assets: number;
  final_pass_rate_pct: number;
  escalated_rate_pct: number;
  safe_handling_rate_pct: number;
  avg_score_before: number;
  avg_score_after: number;
  avg_score_gain: number;
  mean_iterations: number;
  defect_detection_rate_pct: number | null;
  regression_rate_pct: number;
  avg_credits_per_asset: number;
}

export interface BenchmarkCategoryRow {
  id: string;
  label: string;
  before: number;
  naive_retry: number;
  blind_template: number;
  dreamguard: number;
  dreamguard_outcome: string;
}

export interface BenchmarkBundle {
  generated_by: string;
  option: string;
  target_platform: string;
  one_line_comment: string;
  campaigns: CampaignCase[];
  benchmark: {
    total_assets: number;
    defect_profiles: number;
    brands_tested: number;
    detector_hits: string;
    defect_detection_rate_pct: number;
    methodology_note: string;
    strategies: BenchmarkStrategy[];
    per_category: BenchmarkCategoryRow[];
  };
}
