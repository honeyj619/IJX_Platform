import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Check, CheckCircle2, ChevronDown, ChevronRight, Download,
  FileText, GripVertical, LoaderCircle, Paperclip, Plus, Presentation, Redo2,
  RefreshCw, Save, Search, Sparkles, Trash2, Undo2, X,
} from "lucide-react";
import {
  presentationParamOptions, presentationSlides, presentationTemplateList, presentationTemplates,
  type PresentationModeId, type PresentationSlide,
} from "../data/presentation";
import PresentationTemplatePreview from "../components/PresentationTemplatePreview";
import { useWorkbenchResultBridge } from "../hooks/useWorkbenchResultBridge";
import { useRuyiStore } from "../store/ruyiStore";

export interface PresentationRouteState {
  mode?: PresentationModeId;
  title?: string;
  prompt?: string;
  pageCount?: string;
  audience?: string;
  scene?: string;
  tone?: string;
  language?: string;
  textStyle?: string;
  template?: string;
  attachments?: string[];
  /** 需求已确认（来自如意助手发送），进入工作台后自动开始生成大纲 */
  autoGenerate?: boolean;
}

interface PresentationWorkbenchProps {
  initialState?: PresentationRouteState;
  onBack?: () => void;
}

type WorkbenchStage = "requirement" | "outlineGenerating" | "outlineReview" | "contentGenerating" | "contentReview";
type GenerationStatus = "pending" | "processing" | "completed" | "failed";
type FinalFileStatus = "idle" | "generating" | "ready";

interface OutlinePage {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
}

interface OutlineChapter {
  id: string;
  title: string;
  expanded: boolean;
  pages: OutlinePage[];
}

interface SavedPresentation {
  id: string;
  title: string;
  mode: string;
  template: string;
  pages: number;
  updatedAt: string;
  updatedDate: string;
  finalReady: boolean;
  /** 生成失败标记 */
  failed?: boolean;
  /** 失败发生的时间戳（ms）；超过 1 天的失败项不再展示 */
  failedAt?: number;
}

const acceptedExtensions = ["txt", "md", "markdown", "pdf", "xlsx", "xls", "docx"];
const generationSteps = [
  { title: "理解主题需求", detail: ["提炼演示目标与核心观点", "确认受众、场景和表达方式"] },
  { title: "设计视觉风格", detail: ["匹配所选演示模板", "确定页面层级和视觉节奏"] },
  { title: "收集相关内容", detail: ["分析参考附件与需求描述", "整理支撑观点和内容依据"] },
  { title: "生成PPT大纲", detail: ["组织章节和页面顺序", "生成页面标题、摘要和内容要点"] },
];
const contentGenerationSteps = [
  ...generationSteps,
  { title: "应用模板样式", detail: ["按新模板重排页面版式", "替换配色与字体规范"] },
];

/** 列表排序用时间：优先失败时间戳，其次 updatedDate（YYYY-MM-DD），同日以 id 中时间戳（新生成）优先 */
const toDate = (dateStr: string, failedAt?: number, id?: string): number => {
  if (failedAt) return failedAt;
  const t = Date.parse(dateStr);
  if (!Number.isNaN(t)) return t;
  const idNum = id?.startsWith("ppt-") ? Number(id.slice(4)) : 0;
  return idNum || 0;
};

const initialHistory: SavedPresentation[] = [
  { id: "annual-summary", title: "2026年度数字化建设总结", mode: "AI智能生成", template: "吉祥品牌", pages: 12, updatedAt: "今天 14:20", updatedDate: "2026-09-26", finalReady: true },
  { id: "project-report", title: "如意空间项目阶段汇报", mode: "文档生成PPT", template: "简约商务", pages: 8, updatedAt: "昨天 16:10", updatedDate: "2026-09-25", finalReady: false },
  { id: "research-share", title: "智能办公应用研究分享", mode: "AI智能生成", template: "清新学术", pages: 15, updatedAt: "9月20日", updatedDate: "2026-09-20", finalReady: true },
  { id: "failed-fresh", title: "IT部门季度复盘（生成失败）", mode: "AI智能生成", template: "吉祥IT主题", pages: 10, updatedAt: "今天 20:15", updatedDate: "2026-10-10", finalReady: false, failed: true, failedAt: Date.now() - 3 * 3600 * 1000 },
];

const createOutline = (variant = 0): OutlineChapter[] => {
  const pages = presentationSlides.map((slide, index) => ({
    id: `outline-${variant}-${index + 1}`,
    title: variant > 0 && index > 0 ? `${slide.title}（优化版）` : slide.title,
    summary: slide.subtitle,
    bullets: [...slide.bullets],
  }));

  return [
    { id: `chapter-${variant}-1`, title: "开篇与背景", expanded: true, pages: pages.slice(0, 2) },
    { id: `chapter-${variant}-2`, title: "核心方案", expanded: true, pages: pages.slice(2, 3) },
    { id: `chapter-${variant}-3`, title: "落地与收益", expanded: false, pages: pages.slice(3) },
  ];
};

const getOutlinePages = (outline: OutlineChapter[]) => outline.flatMap((chapter) => chapter.pages);

const outlineToSlides = (outline: OutlineChapter[]): PresentationSlide[] => getOutlinePages(outline).map((item, index) => ({
  id: index + 1,
  title: item.title,
  subtitle: item.summary,
  bullets: item.bullets,
}));

export default function PresentationWorkbench({ initialState, onBack }: PresentationWorkbenchProps = {}) {
  // 批次4：来源会话成果回流（?sourceConversationId= 时启用）
  const resultBridge = useWorkbenchResultBridge({ capabilityId: 'presentation', resultType: 'presentation', workbenchPath: '/pc_client/ruyi-zone/presentation' });
  const navigate = useNavigate();
  const location = useLocation();
  // 任务2：从对话进入时用 store 启动上下文预填标题/需求描述（不依赖 location.state，刷新不丢失）
  const launchState = resultBridge.launchContext
    ? ({ title: resultBridge.launchContext.title, prompt: resultBridge.launchContext.prompt, autoGenerate: true } as Partial<PresentationRouteState>)
    : {};
  const state = initialState || ({ ...launchState, ...(location.state || {}) }) as PresentationRouteState;
  const [stage, setStage] = useState<WorkbenchStage>("requirement");
  const [workspaceTab, setWorkspaceTab] = useState<"current" | "mine">("current");
  const [title, setTitle] = useState(state.title || "");
  const [prompt, setPrompt] = useState(state.prompt || "");
  const [pageCount, setPageCount] = useState(state.pageCount || "6-10页");
  const [audience, setAudience] = useState(state.audience || "大众");
  const [scene, setScene] = useState(state.scene || "通用");
  const [tone, setTone] = useState(state.tone || "专业");
  const [language, setLanguage] = useState(state.language || "中文");
  const [textStyle, setTextStyle] = useState(state.textStyle || "简洁");
  const [template, setTemplate] = useState(state.template || presentationTemplates[0]);
  const [attachments, setAttachments] = useState(state.attachments || []);
  const [outline, setOutline] = useState<OutlineChapter[]>(createOutline());
  const [outlineEditing, setOutlineEditing] = useState(false);
  const [outlineVersion, setOutlineVersion] = useState(0);
  const [activeGenerationStep, setActiveGenerationStep] = useState(0);
  const [expandedGenerationStep, setExpandedGenerationStep] = useState<number | null>(0);
  const [generationFailed, setGenerationFailed] = useState(false);
  const [slides, setSlides] = useState<PresentationSlide[]>(presentationSlides);
  const [selectedSlideId, setSelectedSlideId] = useState(1);
  const [finalFileStatus, setFinalFileStatus] = useState<FinalFileStatus>("idle");
  const [isSaved, setIsSaved] = useState(true);
  const [history, setHistory] = useState(initialHistory);
  const [historySearch, setHistorySearch] = useState("");
  const [historyMode, setHistoryMode] = useState("全部");
  const [historyTemplate, setHistoryTemplate] = useState("全部");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [templatePreviewId, setTemplatePreviewId] = useState<string | null>(null);
  // 内容工作台暂存的新模板名（点"重新生成内容"才生效）
  const [pendingTemplateName, setPendingTemplateName] = useState<string | null>(null);
  // 重新生成覆盖层（独立于 stage，避免与历史流程状态机相互干扰）
  const [regenerating, setRegenerating] = useState(false);
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [toast, setToast] = useState("");
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);
  const [draggedOutlineId, setDraggedOutlineId] = useState<string | null>(null);
  const [draggedSlideId, setDraggedSlideId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resolvedTitle = title.trim() || prompt.trim().replace(/^(请|帮我|生成|做一份|制作)/, "").slice(0, 32) || "未命名演示文稿";
  // V7.1：生成过程中锁定"返回聊天窗口"（防半途中断；可切换其他会话，生成不中断）
  const backLocked = stage === "outlineGenerating" || stage === "contentGenerating" || regenerating;
  const selectedSlide = slides.find((slide) => slide.id === selectedSlideId) || slides[0];
  const contentStage = stage === "contentGenerating" || stage === "contentReview";
  const filteredHistory = useMemo(() => history.filter((item) => {
    // 生成失败项：超过 1 天不再展示
    if (item.failed && item.failedAt && Date.now() - item.failedAt > 24 * 3600 * 1000) return false;
    return (
      item.title.toLowerCase().includes(historySearch.trim().toLowerCase())

      && (historyTemplate === "全部" || item.template === historyTemplate)
      && (!historyStartDate || item.updatedDate >= historyStartDate)
      && (!historyEndDate || item.updatedDate <= historyEndDate)
    );
  }).sort((a, b) => toDate(b.updatedDate, b.failedAt, b.id) - toDate(a.updatedDate, a.failedAt, a.id)), [history, historyEndDate, historyMode, historySearch, historyStartDate, historyTemplate]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if ((stage !== "outlineGenerating" && stage !== "contentGenerating" && !regenerating) || generationFailed) return;
    const totalSteps = stage === "contentGenerating" ? contentGenerationSteps.length : generationSteps.length;
    if (activeGenerationStep >= totalSteps) {
      if (stage === "outlineGenerating" && !regenerating) {
        setOutline(createOutline(outlineVersion));
        setOutlineEditing(false);
        setStage("outlineReview");
        setExpandedGenerationStep(null);
        setIsSaved(false);
      }
      return;
    }
    setExpandedGenerationStep(activeGenerationStep);
    const timer = window.setTimeout(() => setActiveGenerationStep((current) => current + 1), 650);
    return () => window.clearTimeout(timer);
  }, [activeGenerationStep, generationFailed, outlineVersion, stage]);

  useEffect(() => {
    if (stage !== "contentGenerating") return;
    // 与步骤动画同步：五步（含"应用模板样式"）走完后进入内容页
    const total = contentGenerationSteps.length * 650 + 900;
    const timer = window.setTimeout(() => {
      const nextSlides = outlineToSlides(outline);
      setSlides(nextSlides);
      setSelectedSlideId(nextSlides[0]?.id || 1);
      setPendingTemplateName(null);
      setStage("contentReview");
      setFinalFileStatus("idle");
      setIsSaved(false);
    }, total);
    return () => window.clearTimeout(timer);
  }, [outline, stage]);

  useEffect(() => {
    if (finalFileStatus !== "generating") return;
    const timer = window.setTimeout(() => {
      setFinalFileStatus("ready");
      setIsSaved(true);
      setToast("最终PPT文件已生成");
    }, 1300);
    return () => window.clearTimeout(timer);
  }, [finalFileStatus]);

  const markChanged = () => {
    setIsSaved(false);
    if (finalFileStatus === "ready") setFinalFileStatus("idle");
  };

  const startOutlineGeneration = (outlineOnly = false, promptOverride?: string) => {
    if (!(promptOverride ?? prompt).trim()) return;
    setGenerationFailed(false);
    setActiveGenerationStep(outlineOnly ? generationSteps.length - 1 : 0);
    setExpandedGenerationStep(outlineOnly ? generationSteps.length - 1 : 0);
    setStage("outlineGenerating");
  };

  // 如意助手发送需求后进入：跳过需求编辑态，直接开始生成大纲（附件非必填）
  useEffect(() => {
    if (state.autoGenerate && state.prompt?.trim() && stage === "requirement") {
      startOutlineGeneration(false);
    }
    // 仅挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // P0：从对话携带来源会话进入时，读取持久化启动上下文，自动带入标题与需求描述并启动大纲生成
  // V3：同时带入 confirmedParams（页数/受众/场景/语气/文本量/语言/模板）与附件
  useEffect(() => {
    if (state.prompt?.trim()) return; // 显式 initialState 优先
    const sourceId = resultBridge.sourceConversationId;
    if (!sourceId) return;
    const context = useRuyiStore.getState().getWorkbenchLaunchContext(sourceId, "presentation");
    if (!context) return;
    if (context.title) setTitle(context.title);
    const params = context.confirmedParams ?? {};
    const pickStr = (key: string): string | undefined =>
      typeof params[key] === "string" && (params[key] as string).trim() ? (params[key] as string) : undefined;
    const nextPageCount = pickStr("pageCount"); if (nextPageCount) setPageCount(nextPageCount);
    const nextAudience = pickStr("audience"); if (nextAudience) setAudience(nextAudience);
    const nextScene = pickStr("scene"); if (nextScene) setScene(nextScene);
    const nextTone = pickStr("tone"); if (nextTone) setTone(nextTone);
    const nextTextStyle = pickStr("textStyle"); if (nextTextStyle) setTextStyle(nextTextStyle);
    const nextLanguage = pickStr("language"); if (nextLanguage) setLanguage(nextLanguage);
    const nextTemplate = pickStr("template");
    if (nextTemplate && presentationTemplates.includes(nextTemplate)) setTemplate(nextTemplate);
    if (context.attachments && context.attachments.length > 0) {
      setAttachments((current) => (current.length > 0 ? current : [...context.attachments!]));
    }
    if (context.prompt) {
      setPrompt(context.prompt);
      // 闭包中的 prompt 是首帧值（可能为空），必须显式传入
      startOutlineGeneration(false, context.prompt);
    }
    // 仅挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestRegenerateOutline = () => setConfirmAction({
    title: "重新生成大纲",
    message: "重新生成后将覆盖当前大纲，但会保留PPT需求、模板和参考附件。",
    onConfirm: () => {
      setOutlineVersion((current) => current + 1);
      setOutlineEditing(false);
      startOutlineGeneration(true);
    },
  });

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files);
    if (selected.some((file) => !acceptedExtensions.includes(file.name.split(".").pop()?.toLowerCase() || ""))) {
      setUploadError("文件格式不支持");
      return;
    }
    if (selected.reduce((sum, file) => sum + file.size, 0) > 10 * 1024 * 1024) {
      setUploadError("参考附件总大小不能超过 10 MB");
      return;
    }
    const next = [...new Set([...attachments, ...selected.map((file) => file.name)])];
    if (next.length > 10) {
      setUploadError("附件最多上传 10 个");
      return;
    }
    setAttachments(next);
    setUploadError("");
    markChanged();
  };

  const updateOutlineChapter = (id: string, patch: Partial<OutlineChapter>) => {
    setOutline((current) => current.map((chapter) => chapter.id === id ? { ...chapter, ...patch } : chapter));
    markChanged();
  };

  const updateOutlinePage = (id: string, patch: Partial<OutlinePage>) => {
    setOutline((current) => current.map((chapter) => ({
      ...chapter,
      pages: chapter.pages.map((page) => page.id === id ? { ...page, ...patch } : page),
    })));
    markChanged();
  };

  const updateOutlineBullet = (id: string, bulletIndex: number, value: string) => {
    setOutline((current) => current.map((chapter) => ({
      ...chapter,
      pages: chapter.pages.map((page) => page.id === id ? {
        ...page, bullets: page.bullets.map((bullet, index) => index === bulletIndex ? value : bullet),
      } : page),
    })));
    markChanged();
  };

  const createOutlinePage = (id: string): OutlinePage => ({
    id,
    title: "新增页面",
    summary: "请输入本页需要表达的核心信息",
    bullets: ["新增内容要点"],
  });

  const addOutlineChapter = () => {
    const timestamp = Date.now();
    setOutline((current) => [...current, {
      id: `chapter-new-${timestamp}`,
      title: "新增章节",
      expanded: true,
      pages: [createOutlinePage(`outline-new-${timestamp}`)],
    }]);
    setOutlineEditing(true);
    markChanged();
  };

  const addOutlinePage = (chapterId: string) => {
    setOutline((current) => current.map((chapter) => chapter.id === chapterId ? {
      ...chapter,
      expanded: true,
      pages: [...chapter.pages, createOutlinePage(`outline-new-${Date.now()}`)],
    } : chapter));
    setOutlineEditing(true);
    markChanged();
  };

  const deleteOutlinePage = (id: string) => setConfirmAction({
    title: "删除大纲页面",
    message: "删除后页面编号将自动更新，确定继续吗？",
    onConfirm: () => {
      setOutline((current) => current.map((chapter) => ({
        ...chapter,
        pages: chapter.pages.filter((page) => page.id !== id),
      })));
      markChanged();
    },
  });

  const deleteOutlineChapter = (id: string) => setConfirmAction({
    title: "删除大纲章节",
    message: "删除章节后，该章节内的全部页面也会删除，确定继续吗？",
    onConfirm: () => {
      setOutline((current) => current.filter((chapter) => chapter.id !== id));
      markChanged();
    },
  });

  const reorderOutline = (targetId: string) => {
    if (!draggedOutlineId || draggedOutlineId === targetId) return;
    setOutline((current) => {
      const next = [...current];
      const from = next.findIndex((chapter) => chapter.id === draggedOutlineId);
      const to = next.findIndex((chapter) => chapter.id === targetId);
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDraggedOutlineId(null);
    markChanged();
  };

  const reorderSlides = (targetId: number) => {
    if (!draggedSlideId || draggedSlideId === targetId) return;
    setSlides((current) => {
      const next = [...current];
      const from = next.findIndex((item) => item.id === draggedSlideId);
      const to = next.findIndex((item) => item.id === targetId);
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((item, index) => ({ ...item, id: index + 1 }));
    });
    setSelectedSlideId(1);
    setDraggedSlideId(null);
    markChanged();
  };

  const updateSelectedSlide = (patch: Partial<PresentationSlide>) => {
    if (!selectedSlide) return;
    setSlides((current) => current.map((item) => item.id === selectedSlide.id ? { ...item, ...patch } : item));
    markChanged();
  };

  const downloadOutline = () => {
    const text = outline.map((chapter, chapterIndex) => [
      `第${chapterIndex + 1}章 ${chapter.title}`,
      ...chapter.pages.map((page, pageIndex) => `${pageIndex + 1}. ${page.title}\n${page.summary}\n${page.bullets.map((bullet) => `- ${bullet}`).join("\n")}`),
    ].join("\n\n")).join("\n\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${resolvedTitle}-大纲.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast("大纲已下载");
  };

  // 失败 PPT 重新生成：走与生成 PPT 一致的步骤动画，完成后恢复为正常条目
  const handleRegenerateFailed = (item: SavedPresentation) => {
    setTitle(item.title.replace(/（生成失败）/, ''));
    setTemplate(item.template);
    setWorkspaceTab("current");
    setRegenerating(true);
    setActiveGenerationStep(0);
    setExpandedGenerationStep(0);
    window.setTimeout(() => {
      setRegenerating(false);
      const nextSlides = outlineToSlides(outline);
      setSlides(nextSlides);
      setSelectedSlideId(nextSlides[0]?.id || 1);
      setStage("contentReview");
      setFinalFileStatus("idle");
      // 清除失败态并刷新时间
      setHistory((current) => current.map((value) => value.id === item.id
        ? { ...value, failed: false, failedAt: undefined, title: value.title.replace(/（生成失败）/, ''), updatedAt: "刚刚", updatedDate: "2026-10-10" }
        : value));
      setToast("PPT已重新生成");
    }, contentGenerationSteps.length * 650 + 900);
  };

  const openHistoryItem = (item: SavedPresentation) => {
    setTitle(item.title);
    setPrompt(`根据历史记录继续完善《${item.title}》的PPT内容。`);
    setTemplate(item.template);
    setSlides(presentationSlides.map((slide) => ({ ...slide, bullets: [...slide.bullets] })));
    setSelectedSlideId(1);
    setFinalFileStatus(item.finalReady ? "ready" : "idle");
    setStage("contentReview");
    setWorkspaceTab("current");
    setIsSaved(true);
  };

  const generationStatus = (index: number): GenerationStatus => {
    if (generationFailed && index === activeGenerationStep) return "failed";
    if (regenerating) return index < activeGenerationStep ? "completed" : index === activeGenerationStep ? "processing" : "pending";
    if (stage === "contentReview" || stage === "outlineReview") return "completed";
    if (index < activeGenerationStep) return "completed";
    if ((stage === "outlineGenerating" || stage === "contentGenerating") && index === activeGenerationStep) return "processing";
    return "pending";
  };

  const renderProgress = (mode?: "content") => (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      {(mode === "content" || stage === "contentGenerating" ? contentGenerationSteps : generationSteps).map((step, index) => {
        const status = generationStatus(index);
        const expanded = expandedGenerationStep === index;
        return (
          <div key={step.title} className="border-b border-gray-100 last:border-b-0">
            <button type="button" onClick={() => setExpandedGenerationStep(expanded ? null : index)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-gray-50">
              <span className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full ${status === "completed" ? "bg-green-50 text-green-600" : status === "processing" ? "bg-theme-50 text-theme-600" : status === "failed" ? "bg-red-50 text-red-600" : "bg-gray-100 text-gray-400"}`}>
                {status === "completed" ? <Check size={13} /> : status === "processing" ? <LoaderCircle size={13} className="animate-spin" /> : status === "failed" ? <X size={13} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium text-gray-700">{step.title}</span>
              {expanded ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
            </button>
            {expanded && <div className="space-y-1.5 bg-gray-50 px-12 py-3 text-xs leading-5 text-gray-500">{step.detail.map((item) => <div key={item} className="flex gap-2"><span className="text-green-500">{status === "completed" ? "✓" : "·"}</span>{item}</div>)}</div>}
          </div>
        );
      })}
    </div>
  );

  const renderRequirementCanvas = () => (
    <div className="mx-auto flex aspect-video w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-gray-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-gray-100 px-8 py-5 text-xs text-gray-400"><span className="font-semibold tracking-[0.16em] text-theme-600">JUNEYAO AIR</span><span>{template}</span></div>
      <div className="flex flex-1 flex-col items-center justify-center px-12 text-center"><span className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-theme-50 text-theme-600"><Presentation size={24} /></span><h1 className="text-3xl font-bold text-gray-900">{resolvedTitle}</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-gray-500">{prompt || "在右侧录入PPT主题、核心内容和使用场景，开始创建演示文稿。"}</p><div className="mt-8 flex flex-wrap justify-center gap-2 text-xs text-gray-500">{[pageCount, audience, scene, tone].map((item) => <span key={item} className="rounded bg-gray-50 px-3 py-1.5">{item}</span>)}</div></div>
      <div className="border-t border-gray-100 px-8 py-3 text-center text-[11px] text-gray-400">PPT需求预览</div>
    </div>
  );

  const renderOutlineCanvas = () => (
    <div className="mx-auto max-w-4xl space-y-4">
      {stage === "outlineGenerating" && (
        <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
            <LoaderCircle size={28} className="animate-spin text-theme-600" />
            <div className="mt-4 text-sm font-semibold text-gray-700">正在根据已确认的要求生成大纲</div>
            <div className="mt-2 text-xs text-gray-400">生成进度请在右侧工作台查看，完成后此处展示大纲</div>
          </div>
        </section>
      )}
      {stage === "outlineReview" && (
        <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">PPT大纲</h2>
              <p className="mt-1 text-xs text-gray-400">拖动章节调整顺序，展开后编辑页面内容</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={downloadOutline} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50">
                下载大纲
              </button>
              <button type="button" onClick={requestRegenerateOutline} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50">
                重新生成
              </button>
              <button type="button" onClick={() => setOutlineEditing((current) => !current)} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50">
                {outlineEditing ? "完成编辑" : "编辑大纲"}
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {outline.map((chapter, chapterIndex) => (
              <div
                key={chapter.id}
                draggable={outlineEditing}
                onDragStart={() => setDraggedOutlineId(chapter.id)}
                onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                onDrop={() => reorderOutline(chapter.id)}
                className="overflow-hidden rounded-lg border border-gray-200 bg-white"
              >
                <div className="flex items-center gap-2 bg-gray-50 px-3 py-2.5">
                  <GripVertical size={15} className={outlineEditing ? "cursor-grab text-gray-400" : "text-gray-200"} />
                  <span className="rounded bg-theme-50 px-2 py-1 text-xs font-semibold text-theme-700">P{chapterIndex + 1}章节</span>
                  <button type="button" onClick={() => updateOutlineChapter(chapter.id, { expanded: !chapter.expanded })} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-gray-800">
                    {chapter.title}
                  </button>
                  <span className="shrink-0 text-[11px] text-gray-400">{chapter.pages.length} 页</span>
                  {outlineEditing && (
                    <button type="button" onClick={() => deleteOutlineChapter(chapter.id)} className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600" title="删除章节">
                      <Trash2 size={14} />
                    </button>
                  )}
                  <button type="button" onClick={() => updateOutlineChapter(chapter.id, { expanded: !chapter.expanded })} className="text-gray-400">
                    {chapter.expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>
                </div>
                {chapter.expanded && (
                  <div className="space-y-3 px-4 py-3">
                    {chapter.pages.map((page, pageIndex) => (
                      <div key={page.id} className="rounded-lg border border-gray-100 bg-gray-50/60 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-gray-400">页面 {pageIndex + 1}</span>
                          {outlineEditing && chapter.pages.length > 1 && (
                            <button type="button" onClick={() => deleteOutlinePage(page.id)} className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-600" title="删除页面">
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <input disabled={!outlineEditing} value={page.title} onChange={(event) => updateOutlinePage(page.id, { title: event.target.value })} className="h-9 w-full rounded-lg border border-transparent bg-white px-3 text-sm font-semibold text-gray-800 outline-none focus:border-theme-200 disabled:bg-transparent" />
                        <input disabled={!outlineEditing} value={page.summary} onChange={(event) => updateOutlinePage(page.id, { summary: event.target.value })} className="mt-2 h-9 w-full rounded-lg border border-transparent bg-white px-3 text-xs text-gray-600 outline-none focus:border-theme-200 disabled:bg-transparent" />
                        <div className="mt-3 space-y-2">
                          {page.bullets.map((bullet, bulletIndex) => (
                            <div key={`${page.id}-${bulletIndex}`} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-theme-400" />
                              <input disabled={!outlineEditing} value={bullet} onChange={(event) => updateOutlineBullet(page.id, bulletIndex, event.target.value)} className="h-8 min-w-0 flex-1 border-b border-gray-100 bg-transparent text-xs text-gray-600 outline-none focus:border-theme-300" />
                              {outlineEditing && (
                                <button type="button" onClick={() => updateOutlinePage(page.id, { bullets: page.bullets.filter((_, bulletItemIndex) => bulletItemIndex !== bulletIndex) })} className="text-gray-300 hover:text-red-500">
                                  <X size={13} />
                                </button>
                              )}
                            </div>
                          ))}
                          {outlineEditing && (
                            <button type="button" onClick={() => updateOutlinePage(page.id, { bullets: [...page.bullets, "新增内容要点"] })} className="inline-flex items-center gap-1 text-xs font-medium text-theme-700">
                              <Plus size={13} />添加内容要点
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {outlineEditing && (
                      <button type="button" onClick={() => addOutlinePage(chapter.id)} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-200 py-2 text-xs font-medium text-gray-500 hover:border-theme-200 hover:text-theme-700">
                        <Plus size={13} />新增页面
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={addOutlineChapter} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-200 py-2.5 text-xs font-medium text-gray-500 hover:border-theme-200 hover:text-theme-700">
            <Plus size={14} />新增章节
          </button>
          <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-400">
            <span>共 {outline.length} 章节 · {outline.reduce((sum, chapter) => sum + chapter.pages.length, 0)} 页</span>
            <span>AI生成内容，仅供参考</span>
          </div>
        </section>
      )}
    </div>
  );

  const renderSlideCanvas = () => {
    if (!selectedSlide) return null;
    return <div className="flex h-full min-h-0"><aside className="scrollbar-hover w-48 flex-shrink-0 overflow-y-auto border-r border-gray-100 bg-gray-50 p-3 max-xl:hidden"><div className="mb-3 flex items-center justify-between text-xs font-semibold text-gray-700"><span>页面缩略图</span><span className="text-gray-400">{slides.length}页</span></div><div className="space-y-2">{slides.map((slide, index) => <button key={slide.id} type="button" draggable onDragStart={() => setDraggedSlideId(slide.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => reorderSlides(slide.id)} onClick={() => setSelectedSlideId(slide.id)} className={`w-full rounded-lg border p-2 text-left ${selectedSlideId === slide.id ? "border-theme-200 bg-theme-50" : "border-gray-200 bg-white"}`}><div className="mb-2 aspect-video rounded bg-white p-2 shadow-inner"><div className="mb-2 h-1 w-8 rounded bg-theme-500" /><div className="space-y-1"><div className="h-1 rounded bg-gray-300" /><div className="h-1 w-3/4 rounded bg-gray-200" /></div></div><div className="truncate text-[11px] font-medium text-gray-700">{index + 1}. {slide.title}</div></button>)}</div></aside><div className="scrollbar-hover min-w-0 flex-1 overflow-y-auto p-5">{<div className="mx-auto flex aspect-video w-full max-w-4xl flex-col overflow-hidden rounded-sm border border-gray-100 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-gray-100 px-8 py-4"><span className="truncate text-xs font-semibold tracking-[0.16em] text-theme-600">JUNEYAO AIR</span><span className="shrink-0 text-xs text-gray-400">{finalFileStatus === "ready" ? "FINAL" : "DRAFT"}</span></div><div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_30%] gap-8 p-8"><div className="flex min-w-0 flex-col justify-center"><div className="mb-4 h-1.5 w-16 rounded bg-theme-600" /><input value={selectedSlide.title} onChange={(event) => updateSelectedSlide({ title: event.target.value })} className="w-full border-none bg-transparent text-2xl font-bold text-gray-900 outline-none xl:text-3xl" /><input value={selectedSlide.subtitle} onChange={(event) => updateSelectedSlide({ subtitle: event.target.value })} className="mt-3 w-full border-none bg-transparent text-sm text-gray-500 outline-none" /><div className="mt-6 space-y-2">{selectedSlide.bullets.map((bullet, index) => <div key={index} className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-theme-500" /><input value={bullet} onChange={(event) => updateSelectedSlide({ bullets: selectedSlide.bullets.map((item, bulletIndex) => bulletIndex === index ? event.target.value : item) })} className="min-w-0 flex-1 bg-transparent text-xs text-gray-700 outline-none" /></div>)}</div></div><div className="grid min-w-0 grid-cols-2 gap-3 rounded-xl bg-gray-50 p-4"><div className="rounded-lg bg-theme-100" /><div className="rounded-lg bg-blue-100" /><div className="rounded-lg bg-amber-100" /><div className="rounded-lg bg-gray-200" /></div></div><div className="border-t border-gray-100 px-8 py-3 text-center text-[11px] text-gray-400">第 {selectedSlide.id} 页</div></div>}</div></div>;
  };

  const renderAttachmentPanel = (editable = true) => <div className="rounded-lg border border-gray-200 bg-white p-3"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-gray-700">参考附件</span>{editable && <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1 text-xs font-medium text-theme-700"><Paperclip size={13} />上传</button>}<input ref={fileInputRef} type="file" multiple accept={acceptedExtensions.map((extension) => `.${extension}`).join(",")} className="hidden" onChange={(event) => { handleFiles(event.target.files); event.target.value = ""; }} /></div>{attachments.length > 0 ? <div className="space-y-2">{attachments.map((item) => <div key={item} className="flex min-w-0 items-center gap-2 rounded bg-gray-50 px-2 py-2 text-xs text-gray-600"><FileText size={13} className="flex-shrink-0 text-theme-500" /><span className="truncate">{item}</span>{editable && <button type="button" onClick={() => { setAttachments((current) => current.filter((value) => value !== item)); markChanged(); }} className="ml-auto text-gray-400 hover:text-red-500"><X size={13} /></button>}</div>)}</div> : <div className="rounded border border-dashed border-gray-300 bg-gray-50/40 px-2 py-4 text-center text-xs text-gray-400">暂无附件，可上传参考文档（非必填）</div>}{uploadError && <div className="mt-2 text-xs text-red-500">{uploadError}</div>}{editable && <div className="mt-2 text-[11px] leading-5 text-gray-400">支持 TXT、MD、PDF、Excel、Word；总大小不超过 10 MB，最多 10 个（非必填）。</div>}</div>;

  const renderRequirementPanel = () => <div className="space-y-4"><div className="rounded-lg border border-gray-200 bg-white p-3"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-gray-700">PPT要求</span><span className="rounded bg-theme-50 px-2 py-0.5 text-xs text-theme-700">可编辑</span></div><div className="space-y-3"><label className="block text-xs text-gray-400">演示标题<input value={title} onChange={(event) => { setTitle(event.target.value); markChanged(); }} placeholder="请输入演示标题（选填）" className="mt-1 h-9 w-full rounded-lg border border-gray-200 px-3 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-theme-100" /></label><label className="block text-xs text-gray-400">需求描述 <span className="text-red-500">*</span><textarea value={prompt} onChange={(event) => { setPrompt(event.target.value); markChanged(); }} rows={5} placeholder="描述演示主题、核心内容和使用场景" className="scrollbar-hover mt-1 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm leading-6 text-gray-800 outline-none focus:ring-2 focus:ring-theme-100" /></label>{([['pageCount', pageCount, setPageCount], ['textStyle', textStyle, setTextStyle], ['audience', audience, setAudience], ['scene', scene, setScene], ['tone', tone, setTone], ['language', language, setLanguage]] as Array<[string, string, (value: string) => void]>).map(([key, value, setter]) => <label key={key} className="block text-xs text-gray-400">{presentationParamOptions[key].label}<select value={value} onChange={(event) => { setter(event.target.value); markChanged(); }} className="mt-1 h-9 w-full rounded-lg border border-gray-200 px-3 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-theme-100">{presentationParamOptions[key].options.map((option) => <option key={option}>{option}</option>)}</select></label>)}</div></div><div className="rounded-lg border border-gray-200 bg-white p-3"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-gray-700">模板选择与预览</span><button type="button" onClick={() => setTemplatePreviewId(presentationTemplateList[0]?.id || null)} className="text-xs font-semibold text-theme-700 hover:underline">更多模板</button></div><div className="grid grid-cols-3 gap-2">{presentationTemplateList.map((tpl) => { const selected = template === tpl.name; return <div key={tpl.id} className={`group relative overflow-hidden rounded-lg border ${selected ? `${tpl.border} ring-1 ring-theme-100` : "border-gray-200 bg-white"}`}><button type="button" onClick={() => { setTemplate(tpl.name); markChanged(); }} className="w-full p-2 text-left"><div className={`relative mb-2 aspect-video rounded ${tpl.surface}`}><div className="p-2"><div className={`h-1 w-6 rounded ${tpl.accent}`} /><div className="mt-1.5 space-y-1"><div className={`h-0.5 w-10 rounded ${tpl.line}`} /><div className="h-0.5 w-7 rounded bg-gray-200" /></div></div><div className="absolute inset-0 flex items-center justify-center bg-gray-900/0 opacity-0 transition-all group-hover:bg-gray-900/35 group-hover:opacity-100"><span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); setTemplatePreviewId(tpl.id); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setTemplatePreviewId(tpl.id); } }} className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-gray-800 shadow-md hover:bg-white">预览</span></div></div><div className="flex items-center justify-between gap-1"><span className="truncate text-[11px] font-medium text-gray-700">{tpl.name}</span>{selected && <Check size={12} className="shrink-0 text-theme-600" />}</div></button></div>; })}</div></div>{renderAttachmentPanel(true)}</div>;

  const renderCurrentPanel = () => {
    if (stage === "requirement") return renderRequirementPanel();
    if (stage === "outlineGenerating") return <div className="space-y-4"><div><h3 className="text-sm font-semibold text-gray-900">生成进度</h3><p className="mt-1 text-xs text-gray-400">正在根据已确认的要求生成大纲</p></div>{renderProgress()}{generationFailed && <button type="button" onClick={() => startOutlineGeneration(activeGenerationStep === generationSteps.length - 1)} className="w-full rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white">重新生成</button>}</div>;
    if (stage === "outlineReview") return <div className="space-y-4"><div className="rounded-lg border border-gray-200 bg-white p-3"><div className="text-sm font-medium text-gray-700">PPT大纲</div><div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded bg-gray-50 p-2"><span className="text-gray-400">预计页数</span><div className="mt-1 font-semibold text-gray-800">{outline.length}页</div></div><div className="rounded bg-gray-50 p-2"><span className="text-gray-400">大纲状态</span><div className="mt-1 font-semibold text-green-700">已生成</div></div></div><p className="mt-3 text-xs leading-5 text-gray-400">可在左侧编辑页面标题、摘要和内容要点。</p></div>{renderAttachmentPanel(false)}</div>;
    return <div className="space-y-4"><div className="rounded-lg border border-gray-200 bg-white p-3"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-gray-700">PPT摘要</span><span className="rounded bg-theme-50 px-2 py-0.5 text-xs text-theme-700">可调整</span></div><div className="space-y-2 text-xs">{[["演示标题", resolvedTitle], ["页数", `${slides.length}页`], ["模板", template], ["受众", audience], ["场景", scene]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span className="text-gray-400">{label}</span><span className="truncate text-right font-medium text-gray-700">{value}</span></div>)}</div>
      <div className="mt-3 border-t border-gray-100 pt-3">
        <div className="mb-3 flex items-center justify-between"><span className="text-sm font-medium text-gray-700">模板选择与预览</span><button type="button" onClick={() => setTemplatePreviewId(presentationTemplateList[0]?.id || null)} className="text-xs font-semibold text-theme-700 hover:underline">重新选择</button></div>
        <div className="grid grid-cols-3 gap-2">{presentationTemplateList.map((tpl) => { const selected = template === tpl.name; return (
          <div key={tpl.id} className={`group relative overflow-hidden rounded-lg border ${selected ? `${tpl.border} ring-1 ring-theme-100` : "border-gray-200 bg-white"} ${selected ? "opacity-60" : ""}`}>
            <button type="button" disabled={selected} title={selected ? "当前使用模板，点击右上角重新选择" : undefined} className={`w-full p-2 text-left ${selected ? "cursor-not-allowed" : ""}`}>
              <div className={`relative mb-2 aspect-video rounded ${tpl.surface}`}>
                <div className="p-2"><div className={`h-1 w-6 rounded ${tpl.accent}`} /><div className="mt-1.5 space-y-1"><div className={`h-0.5 w-10 rounded ${tpl.line}`} /><div className="h-0.5 w-7 rounded bg-gray-200" /></div></div>
                {selected && <div className="absolute inset-0 flex items-center justify-center rounded bg-white/45"><span className="rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-semibold text-gray-400">当前</span></div>}
              </div>
              <div className="flex items-center justify-between gap-1"><span className="truncate text-[11px] font-medium text-gray-700">{tpl.name}</span>{selected && <Check size={12} className="shrink-0 text-theme-600" />}</div>
            </button>
          </div>
        ); })}</div>
      </div></div>{renderAttachmentPanel(false)}<div className={`rounded-lg border p-3 ${finalFileStatus === "ready" ? "border-green-200 bg-green-50" : "border-gray-200 bg-white"}`}><div className="flex items-start gap-3"><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${finalFileStatus === "ready" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>{finalFileStatus === "generating" ? <LoaderCircle size={16} className="animate-spin" /> : finalFileStatus === "ready" ? <CheckCircle2 size={16} /> : <FileText size={16} />}</span><div><div className={`text-sm font-medium ${finalFileStatus === "ready" ? "text-green-800" : "text-gray-800"}`}>{finalFileStatus === "generating" ? "正在生成最终PPT文件" : finalFileStatus === "ready" ? "最终PPT文件已生成" : "待生成最终PPT文件"}</div><p className="mt-1 text-xs leading-5 text-gray-500">{finalFileStatus === "ready" ? "可下载演示文件或继续编辑。" : "确认PPT内容无误后生成最终文件。"}</p></div></div></div></div>;
  };

  const renderHistoryPanel = () => <div className="space-y-3"><div className="rounded-lg border border-gray-200 bg-white p-3"><div className="relative"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" /><input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="搜索PPT文件名" className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 pl-8 pr-3 text-xs outline-none focus:bg-white" /></div><div className="mt-3 grid grid-cols-2 gap-2"><select value={historyMode} onChange={(event) => setHistoryMode(event.target.value)} className="h-8 rounded-lg border border-gray-200 bg-gray-50 px-2 text-xs"><option>全部</option><option>AI智能生成</option><option>文档生成PPT</option></select><select value={historyTemplate} onChange={(event) => setHistoryTemplate(event.target.value)} className="h-8 rounded-lg border border-gray-200 bg-gray-50 px-2 text-xs"><option>全部</option>{presentationTemplates.map((item) => <option key={item}>{item}</option>)}</select></div><div className="mt-2 grid grid-cols-2 gap-2"><input type="date" value={historyStartDate} onChange={(event) => setHistoryStartDate(event.target.value)} className="h-8 min-w-0 rounded-lg border border-gray-200 bg-gray-50 px-2 text-[11px]" /><input type="date" value={historyEndDate} onChange={(event) => setHistoryEndDate(event.target.value)} className="h-8 min-w-0 rounded-lg border border-gray-200 bg-gray-50 px-2 text-[11px]" /></div></div>{filteredHistory.map((item) => <div key={item.id} role="button" tabIndex={0} onClick={() => openHistoryItem(item)} onKeyDown={(event) => { if (event.key === "Enter") openHistoryItem(item); }} className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm hover:border-theme-200"><div className="flex items-start gap-3"><span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-theme-50 text-theme-700"><Presentation size={17} /></span><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-gray-800">{item.title}</div><div className="mt-2 flex flex-wrap gap-1"><span className="rounded bg-theme-50 px-2 py-0.5 text-[11px] text-theme-700">{item.mode}</span><span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{item.pages}页</span><span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{item.updatedAt}</span>{item.failed && <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600">生成失败</span>}</div></div></div><div className="mt-3 grid grid-cols-2 gap-2">{item.failed ? (
                      <button type="button" onClick={(event) => { event.stopPropagation(); handleRegenerateFailed(item); }} className="inline-flex items-center justify-center gap-1 rounded-lg bg-theme-600 py-1.5 text-xs font-semibold text-white hover:bg-theme-700"><RefreshCw size={13} />重新生成</button>
                    ) : item.finalReady ? <button type="button" onClick={(event) => { event.stopPropagation(); setToast("PPT文件下载已开始"); }} className="inline-flex items-center justify-center gap-1 rounded-lg border border-theme-100 bg-theme-50 py-1.5 text-xs font-medium text-theme-700"><Download size={13} />下载</button> : <div className="flex items-center justify-center rounded-lg bg-gray-50 py-1.5 text-xs text-gray-400">待生成</div>}<button type="button" onClick={(event) => { event.stopPropagation(); setConfirmAction({ title: "删除PPT", message: `确定删除《${item.title}》吗？`, onConfirm: () => setHistory((current) => current.filter((value) => value.id !== item.id)) }); }} className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-100 bg-red-50 py-1.5 text-xs text-red-600"><Trash2 size={13} />删除</button></div></div>)}{filteredHistory.length === 0 && <div className="rounded-lg border border-dashed border-gray-200 bg-white px-3 py-8 text-center text-sm text-gray-400">未找到匹配的PPT</div>}</div>;

  const renderBottomActions = () => {
    if (workspaceTab === "mine") return <button type="button" onClick={() => setWorkspaceTab("current")} className="w-full rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white">返回当前PPT</button>;
    if (stage === "requirement") return <button type="button" disabled={!prompt.trim()} onClick={() => startOutlineGeneration(false)} className="w-full rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400">确认要求，生成大纲</button>;
    if (stage === "outlineGenerating") return <button type="button" disabled className="flex w-full items-center justify-center gap-2 rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white opacity-90"><LoaderCircle size={15} className="animate-spin" />正在生成大纲</button>;
    if (stage === "outlineReview") return <div className="space-y-2"><button type="button" onClick={() => {
      // 进入内容生成（overlay 承载过程动画，结束后落内容页）
      setHistory((current) => { const entry = { id: `ppt-${Date.now()}`, title: resolvedTitle, mode: "AI智能生成", template, pages: outline.length, updatedAt: "刚刚", updatedDate: "2026-10-10", finalReady: false }; return current.some(item => item.title === entry.title) ? current : [entry, ...current]; });
      setRegenerating(true); setActiveGenerationStep(0); setExpandedGenerationStep(0);
      window.setTimeout(() => {
        setRegenerating(false);
        const nextSlides = outlineToSlides(outline);
        setSlides(nextSlides);
        setSelectedSlideId(nextSlides[0]?.id || 1);
        setStage("contentReview");
        setFinalFileStatus("idle");
        setIsSaved(false);
        setToast("PPT已生成并保存至我的PPT");
        resultBridge.recordResult(title.trim() || state.title || '未命名PPT', {
          paramsSummary: [
            { label: '页数', value: pageCount },
            { label: '受众', value: audience },
            { label: '场景', value: scene },
            { label: '语气', value: tone },
            { label: '语言', value: language },
            { label: '文风', value: textStyle },
          ],
          templateName: template,
          outline: outline.map((item) => item.title),
        });
      }, contentGenerationSteps.length * 650 + 900);
    }} className="flex w-full items-center justify-center gap-2 rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white"><Sparkles size={15} />确认大纲并生成PPT内容</button><button type="button" onClick={() => { setIsSaved(true); setToast("大纲已保存"); }} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-600 hover:bg-gray-50"><Save size={14} />保存</button></div>;
    if (stage === "contentGenerating") return <button type="button" disabled className="flex w-full items-center justify-center gap-2 rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white opacity-90"><LoaderCircle size={15} className="animate-spin" />正在生成PPT内容</button>;
    return <div className="space-y-2">{pendingTemplateName !== null && pendingTemplateName !== template ? (
      <button type="button" onClick={() => setConfirmAction({ title: "重新生成PPT", message: "是否确认清除当前内容并重新生成PPT？", onConfirm: () => { const next = pendingTemplateName; setPendingTemplateName(null); setTemplate(next); markChanged(); setFinalFileStatus("idle"); setRegenerating(true); setActiveGenerationStep(0); setExpandedGenerationStep(0); window.setTimeout(() => { setRegenerating(false); const nextSlides = outlineToSlides(outline); setSlides(nextSlides); setSelectedSlideId(nextSlides[0]?.id || 1); setToast("PPT已按新模板重新生成"); }, contentGenerationSteps.length * 650 + 900); } })} className="flex w-full items-center justify-center gap-2 rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-theme-700"><RefreshCw size={15} />重新生成ppt</button>
    ) : finalFileStatus === "ready" ? <button type="button" onClick={() => setToast("PPT文件下载已开始")} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-3 py-2.5 text-sm font-semibold text-white"><Download size={15} />下载最终PPT文件</button> : <button type="button" disabled={finalFileStatus === "generating"} onClick={() => setFinalFileStatus("generating")} className="flex w-full items-center justify-center gap-2 rounded-lg bg-theme-600 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-80">{finalFileStatus === "generating" ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}{finalFileStatus === "generating" ? "正在生成最终PPT文件" : "确认PPT内容，生成最终文件"}</button>}</div>;
  };

  return <div className="relative flex h-full min-h-0 bg-gray-50 text-gray-900"><section className="flex min-w-0 flex-1 flex-col border-r border-gray-200 bg-white"><header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-4"><div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => onBack ? onBack() : navigate("/pc_client/ruyi-zone")} disabled={backLocked} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent" title={backLocked ? "生成过程中不可返回聊天窗口，可切换其他会话，生成不会中断" : "返回如意空间"}><ArrowLeft size={18} /></button><div className="min-w-0"><div className="flex items-center gap-1.5 text-xs text-gray-500"><button type="button" onClick={() => onBack ? onBack() : navigate("/pc_client/ruyi-zone")} disabled={backLocked} className="transition-colors hover:text-theme-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40">如意空间</button><span className="text-gray-300">/</span><span className="text-gray-600">PPT工作台</span></div><div className="truncate text-sm font-semibold text-gray-900">{resolvedTitle}</div></div></div></header><div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/50 px-4 py-2"><button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-200"><Undo2 size={15} />撤回</button><button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-200"><Redo2 size={15} />重做</button></div><div className="relative min-h-0 flex-1 overflow-hidden">{regenerating ? <div className="absolute inset-0 z-40 overflow-y-auto bg-white px-6 py-10 scrollbar-hover"><div className="mx-auto w-full max-w-xl"><div className="mb-5 flex items-center gap-2.5"><LoaderCircle size={20} className="animate-spin text-theme-600" /><div><div className="text-sm font-semibold text-gray-800">正在重新生成PPT内容</div><div className="text-xs text-gray-400">按新模板组织页面结构、版式与内容要点</div></div></div>{renderProgress("content")}</div></div> : contentStage ? renderSlideCanvas() : <div className="scrollbar-hover h-full overflow-y-auto px-8 py-6">{stage === "requirement" ? renderRequirementCanvas() : renderOutlineCanvas()}</div>}</div><footer className="grid grid-cols-3 items-center gap-3 border-t border-gray-100 bg-gray-50 px-4 py-2"><div className="text-xs text-gray-500">{isSaved ? "已保存" : "有未保存内容"}</div><div className="text-center text-[11px] text-gray-400">内容AI辅助生成，请谨慎识别</div><div className="text-right text-xs text-gray-500">{contentStage ? `${slides.length} 页` : stage === "outlineReview" ? `${outline.length} 页` : pageCount}</div></footer></section><aside className="flex h-full w-80 flex-shrink-0 flex-col border-l border-gray-200 bg-gray-50 "><div className="border-b border-gray-200 bg-white px-4 pb-3 pt-4"><div className="mb-3 flex items-center gap-2 text-theme-700"><Presentation size={18} /><span className="text-sm font-semibold">PPT工作台</span></div><div className="grid grid-cols-2 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 p-1 text-sm">{[{ id: "current", label: "当前PPT" }, { id: "mine", label: "我的PPT" }].map((item) => <button key={item.id} type="button" onClick={() => setWorkspaceTab(item.id as "current" | "mine")} className={`rounded-md px-3 py-2 font-semibold ${workspaceTab === item.id ? "bg-theme-600 text-white shadow-sm" : "text-gray-500 hover:bg-white"}`}>{item.label}</button>)}</div><div className="mt-2 text-xs leading-5 text-gray-500">{workspaceTab === "current" ? "查看并处理当前PPT的生成流程" : "查看历史保存的PPT"}</div></div><div className="scrollbar-hover min-h-0 flex-1 overflow-y-auto p-4">{workspaceTab === "current" ? renderCurrentPanel() : renderHistoryPanel()}</div><div className="flex-shrink-0 border-t border-gray-200 bg-white p-4">{renderBottomActions()}</div></aside>{toast && <div className="absolute bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-gray-900 px-4 py-2 text-sm text-white shadow-xl">{toast}</div>}{confirmAction && <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-4"><div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl"><div className="text-base font-semibold text-gray-900">{confirmAction.title}</div><p className="mt-2 text-sm leading-6 text-gray-500">{confirmAction.message}</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setConfirmAction(null)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-600">取消</button><button type="button" onClick={() => { confirmAction.onConfirm(); setConfirmAction(null); }} className="rounded-lg bg-theme-600 px-4 py-2 text-sm font-semibold text-white">确认</button></div></div></div>}<PresentationTemplatePreview previewId={templatePreviewId} onClose={() => setTemplatePreviewId(null)} onSwitch={setTemplatePreviewId} onUse={(name) => { setPendingTemplateName(name); setTemplatePreviewId(null); if (stage !== "contentReview") { setTemplate(name); markChanged(); } }} /></div>;
}
