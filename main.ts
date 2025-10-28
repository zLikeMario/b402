import { Address, createWalletClient, Hex, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bsc } from "viem/chains";
import CryptoJs from "crypto-js";
import axios from "axios";
import * as dotenv from "dotenv";

dotenv.config();

const FACILITATOR_URL = "https://facilitator.b402.ai";
const RECEIVER = "0x0000000000000000000000000000000000000000";
const AMOUNT = "1";

// 从环境变量中获取私钥
const PRIVATE_KEY = process.env.PRIVATE_KEY as Hex;
if (!PRIVATE_KEY) throw new Error("缺少环境变量: PRIVATE_KEY");

export async function sendPayment(sellerUrl: string, recipientAddress: Address, amountUSD1: `${number}`) {
  const walletClient = createWalletClient({
    account: privateKeyToAccount(PRIVATE_KEY),
    chain: bsc,
    transport: http(),
  });
  const address = walletClient.account.address;

  const message = {
    from: address,
    to: recipientAddress,
    value: parseUnits(amountUSD1, 18),
    validAfter: BigInt(Math.floor(Date.now() / 1000)),
    validBefore: BigInt(Math.floor(Date.now() / 1000) + 3600),
    nonce: `0x${CryptoJs.lib.WordArray.random(32).toString(CryptoJs.enc.Hex).padStart(64, "0")}` as Hex,
  } as const;

  const domain = {
    name: "B402",
    version: "1",
    chainId: bsc.id,
    verifyingContract: "0xE1C2830d5DDd6B49E9c46EbE03a98Cb44CD8eA5a",
  } as const;

  const types = {
    TransferWithAuthorization: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "validAfter", type: "uint256" },
      { name: "validBefore", type: "uint256" },
      { name: "nonce", type: "bytes32" },
    ],
  } as const;

  const signature = await walletClient.signTypedData({
    domain,
    types,
    message,
    primaryType: "TransferWithAuthorization",
  });

  const serializedMessage = {
    ...message,
    value: message.value.toString(),
    validAfter: message.validAfter.toString(),
    validBefore: message.validBefore.toString(),
  };

  const result = await axios.post<any, any>(`${sellerUrl}/accept-payment`, {
    authorization: serializedMessage,
    signature,
  });
  console.log(result);
  if (result.data?.success) {
    console.log(`交易成功: ${result.data}`);
  } else {
    throw new Error(result.data?.error || "请求失败");
  }
}

sendPayment(FACILITATOR_URL, RECEIVER, AMOUNT);
