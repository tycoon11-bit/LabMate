import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, App as AntApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import './styles/theme.css';
import App from './App.jsx';

dayjs.locale('vi');

// Chỉ chỉnh theme antd: màu, bo góc, font, chuyển động (khớp biến trong theme.css)
const theme = {
  token: {
    colorPrimary: '#0071E3',
    colorInfo: '#0071E3',
    colorText: '#1D1D1F',
    colorTextSecondary: '#6E6E73',
    colorBgLayout: '#F5F5F7',
    colorBorder: '#D2D2D7',
    colorBorderSecondary: '#E8E8ED',
    colorSplit: '#E8E8ED',
    borderRadius: 10,
    borderRadiusLG: 14,
    borderRadiusSM: 8,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif',
    fontSize: 14,
    boxShadow: '0 2px 12px rgba(0,0,0,.06)',
    controlOutline: 'rgba(0,113,227,.25)',
    controlOutlineWidth: 3,
    motionDurationFast: '0.15s',
    motionDurationMid: '0.18s',
    motionDurationSlow: '0.2s',
  },
  components: {
    Button: { borderRadius: 980, borderRadiusLG: 980, borderRadiusSM: 980, primaryShadow: 'none', defaultShadow: 'none', fontWeight: 500 },
    Card: { borderRadiusLG: 14, headerFontSize: 17 },
    Input: { activeShadow: '0 0 0 3px rgba(0,113,227,.2)' },
    InputNumber: { activeShadow: '0 0 0 3px rgba(0,113,227,.2)' },
    Select: { activeOutlineColor: 'rgba(0,113,227,.2)' },
    DatePicker: { activeShadow: '0 0 0 3px rgba(0,113,227,.2)' },
    Table: { headerBg: 'transparent', headerSplitColor: 'transparent', borderColor: '#EFEFF4', rowHoverBg: '#F9F9FB' },
    Menu: { itemBg: 'transparent', horizontalItemSelectedColor: '#1D1D1F', itemSelectedColor: '#1D1D1F', itemColor: '#6E6E73', itemHoverColor: '#1D1D1F', horizontalItemSelectedBg: 'transparent' },
    Modal: { borderRadiusLG: 18 },
    Tag: { defaultBg: '#F2F2F7' },
  },
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ConfigProvider locale={viVN} theme={theme}>
      <AntApp>
        <App />
      </AntApp>
    </ConfigProvider>
  </React.StrictMode>,
);
