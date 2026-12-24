/** Declarative admin resource definitions used by the generic CRUD screens. */
export const RESOURCES = {
  specialties: {
    title: 'التخصصات',
    columns: [['name', 'الاسم'], ['slug', 'slug']],
    fields: [['name', 'الاسم', 'text'], ['slug', 'slug', 'text'], ['position', 'الترتيب', 'number']],
    defaults: { position: 0 },
  },
  testimonials: {
    title: 'قصص النجاح',
    columns: [['author', 'الكاتب'], ['content', 'النص'], ['status', 'الحالة']],
    fields: [['author', 'الكاتب', 'text'], ['content', 'النص', 'textarea'], ['rating', 'التقييم', 'number'], ['status', 'الحالة', 'status']],
    defaults: { author: 'مريض', rating: 5, status: 'publish', published_at: null },
  },
  partners: {
    title: 'الشركاء',
    columns: [['name', 'الاسم'], ['logo', 'الشعار', 'img']],
    fields: [['name', 'الاسم', 'text'], ['logo', 'الشعار', 'image'], ['position', 'الترتيب', 'number']],
    defaults: { position: 0 },
    noExport: true,
  },
  appointments: {
    title: 'طلبات الحجز',
    columns: [['full_name', 'الاسم'], ['phone', 'الهاتف'], ['visit_date', 'التاريخ'], ['visit_time', 'الوقت'], ['visit_type', 'النوع'], ['status', 'الحالة']],
    fields: [['status', 'الحالة', 'appt-status']],
    detail: true,
    noCreate: true,
  },
  messages: {
    title: 'رسائل التواصل',
    columns: [['full_name', 'الاسم'], ['phone', 'الهاتف'], ['email', 'البريد'], ['subject', 'الموضوع'], ['message', 'الرسالة'], ['is_read', 'مقروءة']],
    fields: [['is_read', 'مقروءة', 'checkbox']],
    detail: true,
    noCreate: true,
  },
};
