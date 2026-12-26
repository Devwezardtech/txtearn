import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const WalletPage = () => {
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [withdrawalAmount, setWithdrawalAmount] = useState("");
  const [withdrawalStatus, setWithdrawalStatus] = useState(null);

  useEffect(() => {
    fetchWallet();
  }, [user]);

  const fetchWallet = async () => {
    try {
      const res = await api.get("/wallets/me");
      setWallet(res.data.wallet);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch wallet:", err);
      setLoading(false);
    }
  };

  const handleRequestWithdrawal = async () => {
    if (!wallet || !withdrawalAmount || parseFloat(withdrawalAmount) < 1) {
      setWithdrawalStatus({
        type: "error",
        message: "Minimum withdrawal is $1.00",
      });
      return;
    }

    try {
      const res = await api.post("/withdrawals/request", {
        amount: parseFloat(withdrawalAmount),
      });
      setWithdrawalStatus({
        type: "success",
        message: "Withdrawal request submitted. Pending admin/provider processing.",
      });
      setWithdrawalAmount("");
      fetchWallet();
    } catch (err) {
      setWithdrawalStatus({
        type: "error",
        message: err.response?.data?.message || "Failed to request withdrawal",
      });
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading wallet...</div>;
  if (!wallet) return <div className="text-center py-20 text-txt-gray">Loading wallet data...</div>;

  const {
    // Creator wallet
    creator: {
      balance: creatorBalance,
      pendingBalance: creatorPending,
      frozenBalance: creatorFrozen,
      totalEarned,
      totalWithdrawn,
    },
    // Reader wallet
    reader: {
      balance: readerBalance,
      pendingBalance: readerPending,
      frozenBalance: readerFrozen,
      totalAwarded,
      totalPaidOut,
    },
    // Platform wallet
    platform: {
      balance: platformBalance,
      totalReceived,
      totalDistributed,
    },
    // Available combined balance
    availableBalance,
  } = wallet;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Wallet</h2>

      {/* Balance summary */}
      <div className="txt-card p-6 mb-8">
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div>
            <div className="text-2xl font-bold text-brand-primary">${creatorBalance.toFixed(2)}</div>
            <p className="text-sm text-txt-gray">Creator earnings</p>
            <p className="text-xs text-tgt-gray">Pending: ${creatorPending.toFixed(2)}</p>
          </div>
          <div>
            <div className="text-2xl font-bold text-teal-600">${readerBalance.toFixed(2)}</div>
            <p className="text-sm text-txt-gray">Reader rewards</p>
            <p className="text-xs text-tgt-gray">Pending: ${readerPending.toFixed(2)}</p>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-600">${availableBalance.toFixed(2)}</div>
            <p className="text-sm text-txt-gray">Available</p>
            <p className="text-xs text-tgt-gray">Withdrawable</p>
          </div>
        </div>

        {/* Totals */}
        <div className="mt-4 p-3 rounded-lg border border-txt-light bg-white text-sm">
          <div className="flex justify-between mb-2">
            <span>Total earned</span>
            <span>${totalEarned?.toFixed(2) || "0.00"}</span>
          </div>
          <div className="flex justify-between mb-2">
            <span>Total withdrawn</span>
            <span>${totalWithdrawn?.toFixed(2) || "0.00"}</span>
          </div>
          <div className="flex justify-between mb-2">
            <span>Total awarded (readers)</span>
            <span>{totalAwarded?.toFixed(2) || "0.00"}</span>
          </div>
          <div className="flex justify-between">
            <span>Total paid out (readers)</span>
            <span>{totalPaidOut?.toFixed(2) || "0.00"}</span>
          </div>
        </div>
      </div>

      {/* Withdrawal form */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Request Withdrawal
        </h3>
        <p className="text-txt-gray mb-4">
          Minimum withdrawal: <strong>$1.00</strong>. Available: <strong>${availableBalance.toFixed(2)}</strong>
        </p>

        {withdrawalStatus && (
          <div className="p-3 rounded-lg mb-3 animate-in" style={{
            background: withdrawalStatus.type === "success" ? "rgba(34, 197, 94, 0.15)" : "rgba(251, 191, 36, 0.15)",
            border: withdrawalStatus.type === "success" ? "border-green-200" : "border-red-200",
          }}>
            <span className={`font-medium ${
              withdrawalStatus.type === "success" ? "text-green-600" : "text-red-600"
            }`}>
              {withdrawalStatus.message}
            </span>
          </div>
        )}

        <form
          onSubmit={handleRequestWithdrawal}
          className="space-y-4"
          disabled={availableBalance < 1}
        >
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">
              Amount (USD)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={withdrawalAmount}
              onChange={(e) => setWithdrawalAmount(e.target.value)}
              className="txt-input"
              placeholder="$1.00"
              required
            />
            <p className="text-xs text-tgt-gray">
              Minimum $1.00 · Available: ${availableBalance.toFixed(2)}
            </p>
          </div>

          <button
            type="submit"
            className="txt-btn txt-btn-primary txt-btn-full w-full"
            disabled={availableBalance < 1 || !!withdrawalStatus}
          >
            {withdrawalStatus ? "Submitting..." : "Request Withdrawal"}
          </button>
        </form>
      </div>

      {/* Withdrawal history */}
      {withdrawalStatus && (
        <div className="mt-6 p-3 rounded-lg border-t border-txt-light bg-white text-sm">
          <p className="text-txt-gray mb-2">
            Status: {withdrawalStatus.type === "success" ? "Submitted" : "Error"}
          </p>
        </div>
      )}

      {/* Withdrawal history list */}
      <div className="txt-card p-6">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Withdrawal History
        </h3>
        {wallet && wallet.reader && wallet.reader.totalPaidOut > 0 && (
          <div className="space-y-3 max-h-48 overflow-y-auto">
            {/* Would list past withdrawals - simplified for now */}
            <p className="text-txt-gray text-sm">
              Past withdrawal requests would appear here with status (pending/processing/completed/failed)
            </p>
          </div>
        )}
        {(!wallet || (wallet.reader && wallet.reader.totalPaidOut === 0)) && (
          <div className="txt-empty-state">
            <div className="txt-empty-icon">
              <svg
                className="w-8 h-8 text-txt-gray"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M0 0h24v24H0V0z" fill="none" />
                <path d="M13 2L3 14h9l-1 8 9-5L13 2Z" />
              </svg>
            </div>
            <div>
              <div className="text-lg font-medium text-txt-black mb-1">
                No withdrawal history
              </div>
              <div className="text-sm text-txt-gray">
                Request a withdrawal above to see history.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WalletPage;