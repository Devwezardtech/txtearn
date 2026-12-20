import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const WalletPage = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/wallets/me")
      .then((res) => setWallet(res.data.wallet))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading wallet...</div>;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Wallet</h2>
      <div className="card p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-sm text-txt-gray">Available balance</p>
            <p className="text-3xl font-bold text-txt-black">${wallet?.balance?.toFixed(2) || "0.00"}</p>
          </div>
          <div className="text-right">
            <span className="text-xs font-medium bg-txt-light px-2 py-1 rounded-full text-txt-dark">
              {wallet?.currency || "USD"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 text-center border-t border-txt-light pt-4">
          <div>
            <p className="text-sm text-txt-gray">Earnings</p>
            <p className="font-medium text-txt-black">—</p>
          </div>
          <div>
            <p className="text-sm text-txt-gray">Withdrawable</p>
            <p className="font-medium text-txt-black">—</p>
          </div>
        </div>
      </div>
      <p className="mt-6 text-sm text-txt-gray text-center">
        Payouts via PayMongo / bank. Minimum withdrawal: $1. Earnings are never guaranteed.
      </p>
    </div>
  );
};

export default WalletPage;
