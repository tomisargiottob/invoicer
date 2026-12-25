import { Button, Form, Input } from "antd";
import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import toast from "../../components/Toast";
import { setUser } from "../../store/UserSlice";
import { useDispatch } from 'react-redux'
import { getErrorMessage, getLoginDestination, login, toUser } from "../../requests/userRequest";

function Login() {
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch()
  const navigate = useNavigate();
  const location = useLocation();
  const onFinish = async (values: {email: string, password: string}) => {
    try {
      setLoading(true);
      const response = await login(values)
      localStorage.setItem(
        "logged_user",
        response.token
      );
      dispatch(setUser({user: toUser(response)}))
      setLoading(false);
      toast.success("Sesión iniciada");
      navigate(getLoginDestination(location.state));
    } catch (error) {
      setLoading(false);
      toast.error(getErrorMessage(error, "No se pudo iniciar sesión"));
    }
  };

  useEffect(() => {
    if (localStorage.getItem("logged_user")) {
      navigate(getLoginDestination(location.state));
    }
  }, [navigate]);

  return (
    <AuthLayout
      title="Iniciar sesión"
      subtitle="Ingresá a tu cuenta de Facturama"
      footer={<>¿Todavía no tenés cuenta? <Link to="/register" state={location.state}>Registrate</Link></>}
    >
      <Form layout="vertical" size="large" requiredMark={false} onFinish={onFinish}>
        <Form.Item label="Correo electrónico" name="email" normalize={(value: string) => value.trim()}
                   rules={[
                     { required: true, message: "Ingresá tu correo electrónico" },
                     { type: "email", message: "El correo electrónico no es válido" },
                   ]}>
          <Input type="email" autoComplete="email" placeholder="nombre@ejemplo.com" />
        </Form.Item>
        <Form.Item label="Contraseña" name="password" rules={[{ required: true, message: "Ingresá tu contraseña" }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            Iniciar sesión
          </Button>
        </Form.Item>
      </Form>
    </AuthLayout>
  );
}

export default Login;
