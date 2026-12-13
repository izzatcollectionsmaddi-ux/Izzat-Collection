export function formatStampAddedPush(params: {
  lang?: string;
  shopName: string;
  stampCount: number;
  stampsRequired: number;
}): { title: string; body: string } {
  const { shopName, stampCount, stampsRequired } = params;
  return {
    title: `${shopName} • Stamp Added`,
    body: `Thanks! You now have ${stampCount}/${stampsRequired} stamps.`,
  };
}

export function formatRewardUnlockedCopy(params: {
  lang?: string;
  shopName: string;
  rewardText: string;
}): { title: string; body: string } {
  const { shopName, rewardText } = params;
  return {
    title: `🎉 Free ${rewardText} Unlocked at ${shopName}!`,
    body: `Free item unlocked: ${rewardText}. Show your loyalty card at the counter to redeem!`,
  };
}

export function formatDailyReminderCopy(params: {
  lang?: string;
  shopName: string;
  rewardText: string;
  remainingPurchases: number;
}): { title: string; body: string } {
  const { shopName, rewardText, remainingPurchases } = params;
  const noun = remainingPurchases === 1 ? "purchase" : "purchases";
  return {
    title: `${shopName} Loyalty Reminder`,
    body: `You have ${remainingPurchases} ${noun} remaining to get your free ${rewardText} at ${shopName}.`,
  };
}
