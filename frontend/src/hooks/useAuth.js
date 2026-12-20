import { useAuth } from "../context/AuthContext";

export const useApiAuth = () => {
  const { user, loading, login, register, logout, updateProfile } = useAuth();
  return { user, loading, login, register, logout, updateProfile };
};

export default useApiAuth;
