import { Fragment } from 'react';

function renderStars(text, keyPrefix) {
  if (!text.includes('★')) return text;
  const parts = text.split('★');
  return parts.map((part, idx) => (
    <Fragment key={`${keyPrefix}-s-${idx}`}>
      {part}
      {idx < parts.length - 1 && (
        <span className="inline-flex items-center justify-center px-1.5 py-0.5 mx-0.5 rounded-md bg-[#FDF0EC] border border-[#F0CBC4] text-[#C9654B] font-extrabold text-[0.92em] leading-none align-baseline">
          ★
        </span>
      )}
    </Fragment>
  ));
}

/**
 * Render nội dung câu hỏi JLPT an toàn (không dùng dangerouslySetInnerHTML):
 * - Cú pháp [u]...[/u] hiển thị thành gạch chân nổi bật
 * - Ký hiệu ★ hiển thị nổi bật cho dạng bài Hái sao
 */
export function QuestionText({ text = '', className = '' }) {
  const source = String(text || '');
  const segments = source.split(/(\[u\][\s\S]*?\[\/u\])/g);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        const match = seg.match(/^\[u\]([\s\S]*?)\[\/u\]$/);
        if (match) {
          return (
            <span
              key={`u-${idx}`}
              className="underline decoration-2 decoration-[#E07A5F] underline-offset-4 font-bold text-[#2C3531] px-0.5"
            >
              {renderStars(match[1], `u-${idx}`)}
            </span>
          );
        }
        return <Fragment key={`t-${idx}`}>{renderStars(seg, `t-${idx}`)}</Fragment>;
      })}
    </span>
  );
}
