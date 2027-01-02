import { FormEvent, useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import {
  CUSTOMER_REVIEW_TAGS,
  STAR_RATING_LABELS,
  TECH_REVIEW_TAGS,
} from '../data/levels';
import { ReviewDirection } from '../types';

export interface ReviewModalTarget {
  jobId: string;
  jobTitle: string;
  direction: ReviewDirection;
  targetName: string;
  targetTechnicianId?: string;
  targetCustomerUid?: string;
}

interface ReviewModalProps {
  target: ReviewModalTarget | null;
  onClose: () => void;
  onSubmit: (payload: {
    jobId: string;
    jobTitle: string;
    direction: ReviewDirection;
    targetName: string;
    targetTechnicianId?: string;
    targetCustomerUid?: string;
    rating: 1 | 2 | 3 | 4 | 5;
    tags: string[];
    comment: string;
  }) => Promise<boolean>;
}

export function ReviewModal({ target, onClose, onSubmit }: ReviewModalProps) {
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setRating(5);
    setHoveredStar(0);
    setSelectedTags([]);
    setComment('');
    setError('');
    setIsSubmitting(false);
  }, [target]);

  if (!target) return null;

  const isRatingTech = target.direction === 'customer_to_tech';
  const availableTags = isRatingTech ? TECH_REVIEW_TAGS : CUSTOMER_REVIEW_TAGS;
  const activeStars = hoveredStar || rating;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim() && selectedTags.length === 0) {
      setError('กรุณาเลือกจุดเด่นอย่างน้อย 1 ข้อ หรือเขียนความคิดเห็นสั้น ๆ');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const ok = await onSubmit({
        jobId: target.jobId,
        jobTitle: target.jobTitle,
        direction: target.direction,
        targetName: target.targetName,
        targetTechnicianId: target.targetTechnicianId,
        targetCustomerUid: target.targetCustomerUid,
        rating,
        tags: selectedTags,
        comment: comment.trim(),
      });
      if (ok) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-4">
          <div className="min-w-0 pr-3">
            <h2 id="review-modal-title" className="text-lg font-bold text-slate-900">
              {isRatingTech ? 'ให้คะแนนและรีวิวช่าง' : 'ให้คะแนนและรีวิวลูกค้า'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-gray-500">
              สำหรับงาน: {target.jobTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="rounded-xl bg-gray-50 px-4 py-3 text-center">
            <p className="text-xs font-medium text-gray-500">
              {isRatingTech ? 'ผู้ให้บริการที่กำลังรีวิว' : 'ผู้ว่าจ้างที่กำลังรีวิว'}
            </p>
            <p className="mt-0.5 text-base font-bold text-blue-900">{target.targetName}</p>

            {/* Interactive 5-star picker */}
            <div
              className="mt-3 flex items-center justify-center gap-1.5"
              role="radiogroup"
              aria-label="คะแนน 1 ถึง 5 ดาว"
            >
              {([1, 2, 3, 4, 5] as const).map((starVal) => {
                const filled = starVal <= activeStars;
                return (
                  <button
                    key={starVal}
                    type="button"
                    role="radio"
                    aria-checked={rating === starVal}
                    aria-label={`${starVal} ดาว`}
                    onMouseEnter={() => setHoveredStar(starVal)}
                    onMouseLeave={() => setHoveredStar(0)}
                    onClick={() => setRating(starVal)}
                    className="rounded-lg p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        filled ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-sm font-semibold text-amber-700 tabular-nums">
              {activeStars} ดาว · {STAR_RATING_LABELS[activeStars]}
            </p>
          </div>

          {/* Quick tags */}
          <div>
            <p className="text-xs font-semibold text-gray-700">
              เลือกจุดเด่น (เลือกได้มากกว่า 1 ข้อ)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {availableTags.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-sky-600 bg-sky-50 font-semibold text-blue-900'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {active ? `✓ ${tag}` : tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comment */}
          <div>
            <label htmlFor="review-comment" className="block text-xs font-semibold text-gray-700">
              ความคิดเห็น / ข้อเสนอแนะ
            </label>
            <textarea
              id="review-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                isRatingTech
                  ? 'แชร์ประสบการณ์การทำงาน คุณภาพงาน การตรงต่อเวลา เพื่อให้ข้อมูลเป็นประโยชน์กับลูกค้าท่านอื่น...'
                  : 'แชร์ประสบการณ์การประสานงาน ความชัดเจนของหน้างาน และการชำระเงิน...'
              }
              className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-sky-600 focus:outline-none"
            />
            <p className="mt-1 text-right text-[11px] text-gray-400 tabular-nums">
              {comment.length}/500
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-gray-500">
            * คะแนนและความคิดเห็นนี้จะถูกนำไปคำนวณคะแนนเฉลี่ยและเกณฑ์การยกระดับ Level ให้กับ
            {isRatingTech ? 'ช่าง/ทีมช่าง' : 'ผู้ว่าจ้าง'} (รีวิวได้ 1 ครั้งต่องาน)
          </p>

          <div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'กำลังส่งรีวิว...' : 'ส่งคะแนนและรีวิว'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
