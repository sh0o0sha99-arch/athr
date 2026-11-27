import type { Metadata } from "next";
import { ParentPortal } from "@/components/parent/parent-portal";

export const metadata: Metadata = {
  title: "متابعة ولي الأمر",
  description: "اطّلع على مستوى ابنتكِ في مادة التقنية الرقمية: التحليل القبلي والبعدي، أثر الخطة العلاجية/الإثرائية، والأعمال المقدَّمة.",
};

export default function ParentPage() {
  return <ParentPortal />;
}
