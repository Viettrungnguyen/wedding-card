import heroPhoto from './assets/images/wedding-hero.webp?url';
import groomPhoto from './assets/images/wedding-groom.webp?url';
import bridePhoto from './assets/images/wedding-bride.webp?url';
import firstMeetingPhoto from './assets/images/wedding-first-meeting.webp?url';
import togetherPhoto from './assets/images/wedding-together.webp?url';
import proposalPhoto from './assets/images/wedding-proposal.webp?url';
import weddingDayPhoto from './assets/images/wedding-day.webp?url';
import groomQR from './assets/images/QR_Trung.jpg?url';
import brideQR from './assets/images/QR_loi.jpg?url';

const ceremonyTime = '10:30';

export const wedding = {
  bride: 'Thu Lợi',
  groom: 'Việt Trung',
  initials: 'L & T',
  date: `2027-01-17T${ceremonyTime}:00+07:00`,
  dateLabel: '17 . 01 . 2027',
  weekday: 'Chủ Nhật',
  ceremonyTime,
  lunarDate: '10 tháng Chạp năm Bính Ngọ',
  quote: 'Hôn nhân là chuyện cả đời,\nYêu người vừa ý, cưới người mình thương…',
  families: {
    bride: { father: 'Đỗ Văn Tuấn', mother: 'Nguyễn Thị Hồng Phúc' },
    groom: { father: 'Nguyễn Đình Cương', mother: 'Lại Thị Dậu' },
  },
  events: [
    {
      title: 'Lễ thành hôn', host: 'Nhà trai', time: ceremonyTime,
      address: 'Chùa Hòa Ngãi, Liêm Hà, Ninh Bình',
      map: 'https://www.google.com/maps/search/?api=1&query=FWXG%2BMVV%2C%20H%C3%B2a%20Ng%C3%A3i%2C%20Li%C3%AAm%20H%C3%A0%2C%20Ninh%20B%C3%ACnh%2C%20Vietnam',
    },
    {
      title: 'Đón khách nhà gái', host: 'Nhà gái', time: 'Giờ đón khách sẽ được cập nhật',
      address: 'Đình Triệu Xá, Phủ Lý, Ninh Bình',
      map: 'https://www.google.com/maps/search/?api=1&query=%C4%90%C3%ACnh%20Tri%E1%BB%87u%20X%C3%A1%2C%20Ph%E1%BB%A7%20L%C3%BD%2C%20Ninh%20B%C3%ACnh%2C%20Vietnam',
    },
  ],
  // Nội dung kể chuyện mang tính sáng tác; thêm mốc thật ở đây nếu muốn.
  story: [
    { number: '01', title: 'Một lần gặp gỡ', text: 'Giữa muôn vạn người, thật may vì mình đã tìm thấy nhau.' },
    { number: '02', title: 'Một lời hẹn ước', text: 'Từ những điều giản dị, tình yêu lớn lên mỗi ngày.' },
    { number: '03', title: 'Một đời bên nhau', text: 'Và hôm nay, chúng mình chọn cùng viết tiếp những ngày sau.' },
  ],
  photos: [heroPhoto, groomPhoto, bridePhoto, firstMeetingPhoto, togetherPhoto, proposalPhoto, weddingDayPhoto],
  gifts: [
    { side:'groom', label: 'Chú rể', owner: 'NGUYEN VIET TRUNG', bank: 'Vietcombank', account: '1027939562', qr: groomQR },
    { side:'bride', label: 'Cô dâu', owner: 'DO THI THU LOI', bank: 'Vietcombank', account: '1067221550', qr: brideQR },
  ],
};
export const chapters = ['Lời mời', 'Gặp gỡ', 'Ngày chung đôi', 'Chuyện chúng mình', 'Khoảnh khắc', 'Hẹn gặp bạn', 'Lời hồi đáp'];
