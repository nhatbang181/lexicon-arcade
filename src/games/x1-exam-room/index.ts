import React from 'react';
import type { GameProps } from '../registry';

const X1ExamRoomStub: React.FC<GameProps> = () =>
  React.createElement('div', { 'data-testid': 'x1-exam-room' }, 'Đang khởi tạo Phòng thi X1…');

export default X1ExamRoomStub;
