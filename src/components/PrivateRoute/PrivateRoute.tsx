import '../FormPage/index.css';
import axios from "axios";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { demoProfile, leaveDemo } from "../../demo/session";
import { getErrorMessage, getUserData, toUser } from "../../requests/userRequest";
import { useAppSelector } from "../../store/store";
import { setUser } from "../../store/UserSlice";

const PrivateRoute = (props: { children: React.ReactNode }): JSX.Element => {
    const { children } = props
    const isLoggedIn: boolean = demoProfile !== null || localStorage.getItem('logged_user') !== null;
    const location = useLocation()
    const user = useAppSelector((state) => state.user)
    const navigate = useNavigate()
    const dispatch = useDispatch()
    const [loadError, setLoadError] = useState('')
    
    const logOut = () => {
      // La sesión real sigue guardada mientras se ve la cuenta de ejemplo
      if(demoProfile) return leaveDemo('/demo')
      localStorage.removeItem('logged_user')
      navigate('/login')
    }

    const getUserInformation = async () => {
      try {
        setLoadError('')
        const response = await getUserData(demoProfile ? '' : localStorage.getItem('logged_user')!)
        dispatch(setUser({user: toUser(response)}))
      } catch (err) {
        // Una falla del servidor o de la conexión no es una sesión vencida
        if(axios.isAxiosError(err) && err.response?.status === 401) return logOut()
        setLoadError(getErrorMessage(err, 'No pudimos cargar tus datos. Volvé a intentarlo.'))
      }
    }

    useEffect(()=> {
      if(!user.id && isLoggedIn) {
        getUserInformation()
      }
    },[isLoggedIn])

    useEffect(() => {
      if(user.paymentRequired && location.pathname !== '/profile') {
        navigate('/profile')
      }
    },[location, user])
  
    if(isLoggedIn && !user.id && loadError) {
      return (
        <main className="form-page">
          <div className="form-page-content">
            <h1>No pudimos cargar tu cuenta</h1>
            <div className="form-page-errors" role="alert">{loadError}</div>
            <div className="form-page-actions">
              <button type="button" className="form-page-secondary" onClick={logOut}>Cerrar sesión</button>
              <button type="button" className="button form-page-submit" onClick={getUserInformation}>Reintentar</button>
            </div>
          </div>
        </main>
      )
    }

    return isLoggedIn ? (
      <>{children}</>
    ) : (
      <Navigate
        replace={true}
        to="/login"
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

export default PrivateRoute