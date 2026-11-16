import type { ThemeConfig } from 'antd';
export const mtmsTheme: ThemeConfig = {
  token: {
    colorPrimary: '#165dff',
    colorInfo: '#165dff',
    colorSuccess: '#237804',
    colorWarning: '#ad6800',
    colorError: '#b42318',
    colorText: '#172b4d',
    colorTextSecondary: '#59677c',
    colorBorder: '#d8e0ea',
    colorBgLayout: '#f5f7fa',
    borderRadius: 7,
    controlHeight: 42,
    fontSize: 14,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  components: {
    Button: { fontWeight: 600, primaryShadow: 'none' },
    Input: { paddingBlock: 9, paddingInline: 12 },
    Card: { headerFontSize: 16 },
    Layout: { headerBg: '#ffffff', bodyBg: '#f5f7fa' },
    Menu: { itemHeight: 44, itemBorderRadius: 7 },
  },
};
