import { Button, Form, Input } from "antd";
import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/AuthLayout";
import toast from "../../components/Toast";
import { getErrorMessage, getLoginDestination, login, register, RegisterValues, toUser } from "../../requests/userRequest";
import { setUser } from "../../store/UserSlice";
import { useDispatch } from "react-redux";

// Las mismas reglas se validan en el backend (controllers/users.js).
const passwordRequirements = [
  { label: "Al menos 8 caracteres", test: (value: string) => value.length >= 8 },
  { label: "Una letra mayúscula", test: (value: string) => /[A-Z]/.test(value) },
  { label: "Una letra minúscula", test: (value: string) => /[a-z]/.test(value) },
  { label: "Un número", test: (value: string) => /\d/.test(value) },
  { label: "Un símbolo (por ejemplo ! # $ % . _ -)", test: (value: string) => /[^A-Za-z0-9\s]/.test(value) },
];

function Register() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [form] = Form.useForm();
  const password: string = Form.useWatch("password", form) || "";

  const onFinish = async ({ name, organization, email, password }: RegisterValues) => {
    setLoading(true);
    try {
      await register({ name, organization, email, password });
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo crear la cuenta"));
      setLoading(false);
      return;
    }

    try {
      const response = await login({ email, password });
      localStorage.setItem("logged_user", response.token);
      dispatch(setUser({ user: toUser(response) }));
      toast.success("Cuenta creada. ¡Bienvenido a Facturama!");
      navigate(getLoginDestination(location.state));
    } catch (error) {
      // La cuenta ya existe: solo falló el inicio de sesión automático.
      toast.warning("Cuenta creada. Iniciá sesión para continuar");
      navigate("/login", { state: location.state });
    }
  };

  useEffect(() => {
    if (localStorage.getItem("logged_user")) {
      navigate(getLoginDestination(location.state));
    }
  }, [navigate]);

  return (
    <AuthLayout
      title="Crear cuenta"
      subtitle="Completá tus datos para empezar a facturar"
      footer={<>¿Ya tenés cuenta? <Link to="/login" state={location.state}>Iniciá sesión</Link></>}
    >
      <Form form={form} layout="vertical" size="large" requiredMark={false} scrollToFirstError onFinish={onFinish}>
        <Form.Item label="Nombre" name="name"
                   rules={[
                     { required: true, whitespace: true, message: "Ingresá tu nombre" },
                     {
                       validator: (_, value?: string) =>
                         !value?.trim() || value.trim().length >= 4
                           ? Promise.resolve()
                           : Promise.reject(new Error("El nombre debe tener al menos 4 caracteres")),
                     },
                   ]}>
          <Input autoComplete="name" />
        </Form.Item>
        <Form.Item label="Nombre de la organización" name="organization" tooltip="Puede ser el mismo que tu nombre"
                   rules={[{ required: true, whitespace: true, message: "Ingresá el nombre de tu organización" }]}>
          <Input autoComplete="organization" />
        </Form.Item>
        <Form.Item label="Correo electrónico" name="email" normalize={(value: string) => value.trim()}
                   rules={[
                     { required: true, message: "Ingresá tu correo electrónico" },
                     { type: "email", message: "El correo electrónico no es válido" },
                   ]}>
          <Input type="email" autoComplete="email" placeholder="nombre@ejemplo.com" />
        </Form.Item>
        <Form.Item label="Contraseña" name="password"
                   extra={
                     <ul className="password-checklist">
                       {passwordRequirements.map(({ label, test }) => (
                         <li key={label} className={test(password) ? "met" : ""}>{label}</li>
                       ))}
                     </ul>
                   }
                   rules={[
                     { required: true, message: "Ingresá una contraseña" },
                     {
                       validator: (_, value?: string) =>
                         !value || passwordRequirements.every(({ test }) => test(value))
                           ? Promise.resolve()
                           : Promise.reject(new Error("La contraseña no cumple los requisitos")),
                     },
                   ]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item label="Repetir contraseña" name="confirmPassword" dependencies={["password"]}
                   rules={[
                     { required: true, message: "Repetí la contraseña" },
                     ({ getFieldValue }) => ({
                       validator: (_, value?: string) =>
                         !value || value === getFieldValue("password")
                           ? Promise.resolve()
                           : Promise.reject(new Error("Las contraseñas no coinciden")),
                     }),
                   ]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            Crear cuenta
          </Button>
        </Form.Item>
      </Form>
    </AuthLayout>
  );
}

export default Register;
