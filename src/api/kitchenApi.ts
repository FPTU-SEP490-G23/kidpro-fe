import axiosClient from './axiosClient';
import {
  KitchenDailySummary,
  WeeklyMenu,
  MealHeadcountSnapshot,
  BreakfastHeadcountSnapshot,
  LockHeadcountRequest,
  FoodSampleRetention,
  FoodSampleCreatePayload,
  FoodSampleDisposalPayload,
  FoodConsumptionReport,
  DietaryPreparationUpdatePayload,
  ThreeStepFoodSafetyInspectionLog,
  WeeklyMenuPayload,
} from '../types/kitchen.types';

export const kitchenApi = {
  // ==========================================
  // KHÓA SỐ SUẤT ĂN 08:30 AM
  // ==========================================
  // Lấy dữ liệu báo bếp tổng quan theo ngày
  getDailySummary: (date?: string) => {
    const query = date ? `?date=${date}` : '';
    return axiosClient.get<KitchenDailySummary>(`/kitchen/daily-summary${query}`);
  },

  // Lấy snapshot số học sinh có mặt theo lớp
  getMealHeadcounts: (date?: string) => {
    const query = date ? `?date=${date}` : '';
    return axiosClient.get<MealHeadcountSnapshot>(`/kitchen/meal-headcounts${query}`);
  },

  getBreakfastSnapshot: (date?: string) => {
    const query = date ? `?date=${date}` : '';
    return axiosClient.get<BreakfastHeadcountSnapshot>(`/kitchen/breakfast-snapshots${query}`);
  },

  // Lưu snapshot số học sinh có mặt theo lớp
  lockMealHeadcounts: (payload?: LockHeadcountRequest) => {
    return axiosClient.post<MealHeadcountSnapshot>('/kitchen/meal-headcounts/lock', payload || {});
  },

  // ==========================================
  // QUẢN LÝ DỊ ỨNG & CHẾ ĐỘ ĂN RIÊNG
  // ==========================================
  // Lấy danh sách học sinh có thẻ cảnh báo dị ứng thực phẩm kèm thông tin lớp
  // servingOnly=true: chỉ học sinh đi học hôm đó và có món trong thực đơn chứa dị nguyên của bé
  getStudentsByAllergy: (date?: string, servingOnly = false) => {
    return axiosClient.get<any[]>('/kitchen/allergy-alerts', {
      params: { ...(date ? { date } : {}), ...(servingOnly ? { servingOnly: true } : {}) }
    });
  },

  // Cập nhật trạng thái chuẩn bị suất ăn dị ứng cách ly & in nhãn
  updateDietaryPreparation: (payload: DietaryPreparationUpdatePayload) => {
    return axiosClient.put('/kitchen/special-diets', payload);
  },

  // ==========================================
  // THỰC ĐƠN TUẦN BÁN TRÚ
  // ==========================================
  getWeeklyMenus: (weekStartDate?: string, menuType?: string, dayOfWeek?: number) => {
    const params: Record<string, string | number> = {};
    if (weekStartDate) params.weekStartDate = weekStartDate;
    if (menuType) params.menuType = menuType;
    if (dayOfWeek) params.dayOfWeek = dayOfWeek;
    return axiosClient.get<WeeklyMenu[]>('/kitchen/menus', { params });
  },

  createWeeklyMenu: (data: WeeklyMenu) => {
    return axiosClient.post<WeeklyMenu>('/kitchen/menus', data);
  },

  updateWeeklyMenu: (id: string, data: Partial<WeeklyMenu>) => {
    return axiosClient.put<WeeklyMenu>(`/kitchen/menus/${id}`, data);
  },

  deleteWeeklyMenu: (id: string) => {
    return axiosClient.delete(`/kitchen/menus/${id}`);
  },

  saveWeeklyMenuPlan: (data: WeeklyMenuPayload) => {
    return axiosClient.post('/kitchen/menus', data);
  },

  // ==========================================
  // TIÊU HAO THỰC PHẨM & LƯU MẪU 24H
  // ==========================================
  // Ghi nhật ký lưu mẫu thức ăn từng bữa kèm ảnh chụp và nhiệt độ tủ bảo quản
  createFoodSample: (data: FoodSampleCreatePayload) => {
    return axiosClient.post<FoodSampleRetention>('/kitchen/food-samples', data);
  },

  // Lấy danh sách mẫu thức ăn đang lưu trong tủ theo ngày
  getFoodSamples: (date?: string) => {
    const query = date ? `?date=${date}` : '';
    return axiosClient.get<FoodSampleRetention[]>(`/kitchen/food-samples${query}`);
  },

  disposeFoodSample: (id: string, payload: FoodSampleDisposalPayload) => {
    return axiosClient.put<FoodSampleRetention>(`/kitchen/food-samples/${id}/disposal`, payload);
  },

  getAvailableDishes: async (date?: string, mealSession?: string): Promise<string[]> => {
    const params: Record<string, string> = {};
    if (date) params.date = date;
    if (mealSession) params.mealSession = mealSession;
    const res: any = await axiosClient.get('/kitchen/food-samples/available-dishes', { params });
    if (Array.isArray(res)) return res;
    if (res?.data && Array.isArray(res.data)) return res.data;
    return [];
  },

  // Lưu báo cáo tiêu hao nguyên liệu & kiểm thực
  saveFoodConsumptionReport: (data: FoodConsumptionReport) => {
    return axiosClient.post<FoodConsumptionReport>('/kitchen/consumption-report', data);
  },

  // ==========================================
  // SỔ KIỂM THỰC 3 BƯỚC & LƯU MẪU THỨC ĂN (QĐ 1246/QĐ-BYT)
  // ==========================================
  getThreeStepInspectionLog: (date: string) => {
    return axiosClient.get<ThreeStepFoodSafetyInspectionLog>('/kitchen/inspection-logs', { params: { date } });
  },

  saveThreeStepInspectionLog: (data: ThreeStepFoodSafetyInspectionLog) => {
    return axiosClient.post<ThreeStepFoodSafetyInspectionLog>('/kitchen/inspection-logs', data);
  },

  exportInspectionReportPdf: (date: string) => {
    return axiosClient.get(`/kitchen/inspection-logs/export-pdf?date=${date}`, { responseType: 'blob' });
  },

  disposeInspectionStep3Sample: (id: string | number, notes?: string) => {
    return axiosClient.put(`/kitchen/inspection-logs/step3/${id}/disposal`, { notes });
  },
};

export default kitchenApi;
