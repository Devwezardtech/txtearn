import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import postRoutes from "./postRoutes.js";
import commentRoutes from "./commentRoutes.js";
import likeRoutes from "./likeRoutes.js";
import followRoutes from "./followRoutes.js";
import repostRoutes from "./repostRoutes.js";
import bookmarkRoutes from "./bookmarkRoutes.js";
import viewRoutes from "./viewRoutes.js";
import adRoutes from "./adRoutes.js";
import earningRoutes from "./earningRoutes.js";
import missionRoutes from "./missionRoutes.js";
import rewardRoutes from "./rewardRoutes.js";
import boostRoutes from "./boostRoutes.js";
import feedRoutes from "./feedRoutes.js";
import revenueRoutes from "./revenueRoutes.js";
import walletRoutes from "./walletRoutes.js";
import transactionRoutes from "./transactionRoutes.js";
import payoutRoutes from "./payoutRoutes.js";
import notificationRoutes from "./notificationRoutes.js";
import reportRoutes from "./reportRoutes.js";
import adminRoutes from "./adminRoutes.js";
import withdrawalRoutes from "./withdrawalRoutes.js";
import messageRoutes from "./messageRoutes.js";
import settingsRoutes from "./settingsRoutes.js";

const apiRoutes = {
  auth: authRoutes,
  users: userRoutes,
  posts: postRoutes,
  comments: commentRoutes,
  likes: likeRoutes,
  follows: followRoutes,
  reposts: repostRoutes,
  bookmarks: bookmarkRoutes,
  views: viewRoutes,
  ads: adRoutes,
  earnings: earningRoutes,
  missions: missionRoutes,
  rewards: rewardRoutes,
  boost: boostRoutes,
  wallets: walletRoutes,
  transactions: transactionRoutes,
  payouts: payoutRoutes,
  notifications: notificationRoutes,
  reports: reportRoutes,
  admin: adminRoutes,
  feed: feedRoutes,
  revenue: revenueRoutes,
  withdrawals: withdrawalRoutes,
  messages: messageRoutes,
  settings: settingsRoutes,
};

export default apiRoutes;