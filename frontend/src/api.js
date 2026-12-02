const API_ROOT = "/api";

export async function api(path, options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    credentials: "include",
    ...options,
    headers: options.body instanceof FormData
      ? options.headers
      : { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.message || "ไม่สามารถเชื่อมต่อระบบได้");
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json") ? response.json() : response.blob();
}

export const demoInitial = {
  dashboard: {
    month: "2026-12",
    totalRooms: 40,
    submittedRooms: 32,
    notSubmittedRooms: 8,
    pendingReviews: 12,
    approvedSubmissions: 17,
    rejectedSubmissions: 3,
    recentSubmissions: [],
  },
  readings: [
    { id: 1, roomNumber: "101", residentName: "กมลชนก วัฒนชัย", readingMonth: "2026-12", previousValue: 1240, currentValue: 1268, usage: 28, status: "pending", submittedAt: "2026-12-02T09:30:00" },
    { id: 2, roomNumber: "102", residentName: "ธนกร ศรีสุข", readingMonth: "2026-12", previousValue: 980, currentValue: 1002, usage: 22, status: "pending", submittedAt: "2026-12-02T08:15:00" },
    { id: 3, roomNumber: "203", residentName: "ปวีณา ใจดี", readingMonth: "2026-12", previousValue: 1640, currentValue: 1671, usage: 31, status: "approved", submittedAt: "2026-12-01T14:10:00" },
    { id: 4, roomNumber: "305", residentName: "ณัฐวุฒิ พรหมมา", readingMonth: "2026-12", previousValue: 780, currentValue: 799, usage: 19, status: "rejected", rejectionReason: "ภาพเลขมิเตอร์ไม่ชัดเจน กรุณาถ่ายภาพใหม่", submittedAt: "2026-12-01T11:42:00" },
    { id: 5, roomNumber: "402", residentName: "สุภาวดี แสงทอง", readingMonth: "2026-12", previousValue: 2120, currentValue: 2156, usage: 36, status: "pending", submittedAt: "2026-12-01T10:06:00" },
  ],
  residents: [
    { id: 1, username: "room101", name: "กมลชนก วัฒนชัย", phone: "089-234-5678", roomNumber: "101", isActive: true },
    { id: 2, username: "room102", name: "ธนกร ศรีสุข", phone: "081-456-7890", roomNumber: "102", isActive: true },
    { id: 3, username: "room203", name: "ปวีณา ใจดี", phone: "092-345-6781", roomNumber: "203", isActive: true },
    { id: 4, username: "room305", name: "ณัฐวุฒิ พรหมมา", phone: "086-765-4321", roomNumber: "305", isActive: false },
  ],
  currentMeter: {
    roomNumber: "101", readingMonth: "2026-12", previousValue: 1240,
    deadline: "2026-12-10", isOpen: true, submission: null,
  },
  history: [
    { id: 8, readingMonth: "2026-11", previousValue: 1211, currentValue: 1240, usage: 29, status: "approved", submittedAt: "2026-11-03T10:24:00" },
    { id: 7, readingMonth: "2026-10", previousValue: 1183, currentValue: 1211, usage: 28, status: "approved", submittedAt: "2026-10-04T09:18:00" },
    { id: 6, readingMonth: "2026-09", previousValue: 1152, currentValue: 1183, usage: 31, status: "approved", submittedAt: "2026-09-05T12:10:00" },
  ],
};
