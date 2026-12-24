export interface ChecklistItem {
  id: string;
  name: string;
  check: string;
  level: string;
  hard_fail: boolean;
  stage: string;
}

export interface SourceDoc {
  id: string;
  label: string;
  path: string;
  content: string;
}

export interface AnLabBundle {
  source: string;
  option: string;
  one_line_comment: string;
  images: Record<string, string | null>;
  summary: Record<string, any>;
  cases: Record<string, any>[];
  integrity: Record<string, any>;
  reproducibility: Record<string, any>;
  freeze: Record<string, any>;
  checklist: {
    version?: string;
    items?: ChecklistItem[];
  };
  vision_audit: Record<string, any> | null;
  stage4_summary: Record<string, any> | null;
  sources: SourceDoc[];
}
