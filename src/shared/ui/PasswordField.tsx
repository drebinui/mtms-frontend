import { useState } from 'react';
import { Button, Input, type InputProps } from 'antd';
import { EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
export function PasswordField(props: InputProps) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation('auth');
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      suffix={
        <Button
          type="text"
          size="small"
          aria-label={t(visible ? 'hidePassword' : 'showPassword')}
          aria-pressed={visible}
          onClick={() => {
            setVisible(!visible);
          }}
          icon={
            visible ? (
              <EyeInvisibleOutlined aria-hidden="true" />
            ) : (
              <EyeOutlined aria-hidden="true" />
            )
          }
        />
      }
    />
  );
}
