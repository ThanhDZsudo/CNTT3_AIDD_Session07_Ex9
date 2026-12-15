export const MIN_MINUTES = 15;
export const DEFAULT_MAX_MINUTES = 120;
export const TRAINING_ROOM_MAX_MINUTES = 240;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(time) {
  return typeof time === 'string' && TIME_PATTERN.test(time);
}

const toMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/** Resolve the max allowed booking duration in minutes for a room. */
export function getMaxMinutes(room) {
  if (typeof room === 'string') {
    return room === 'Phòng Mai' ? TRAINING_ROOM_MAX_MINUTES : DEFAULT_MAX_MINUTES;
  }
  const configured = room?.max_minutes ?? room?.maxMinutes;
  if (Number.isInteger(configured) && configured > 0) {
    return configured;
  }
  const roomName = room?.name ?? room?.roomName;
  return roomName === 'Phòng Mai' ? TRAINING_ROOM_MAX_MINUTES : DEFAULT_MAX_MINUTES;
}

const formatLimit = (minutes) => (
  minutes % 60 === 0 ? `${minutes / 60} giờ` : `${minutes} phút`
);

/** Validate booking duration against room-specific min/max limits and return a Vietnamese error message or null. */
export function checkDuration(startTime, endTime, room) {
  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    return 'Thông tin chưa hợp lệ';
  }
  const length = toMinutes(endTime) - toMinutes(startTime);
  if (length <= 0) {
    return 'Giờ kết thúc phải sau giờ bắt đầu';
  }
  if (length < MIN_MINUTES) {
    return `Mỗi lịch cần dài ít nhất ${MIN_MINUTES} phút`;
  }
  const maxMinutes = getMaxMinutes(room);
  if (length > maxMinutes) {
    const roomName = typeof room === 'string' ? room : (room?.name ?? room?.roomName);
    const limitLabel = formatLimit(maxMinutes);
    return roomName
      ? `${roomName} cho đặt tối đa ${limitLabel}`
      : `Mỗi lịch dài tối đa ${limitLabel}`;
  }
  return null;
}
