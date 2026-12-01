// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Terms of Use / Privacy Policy (in-app).
// Shows the real text from TERMS.md / PRIVACY_POLICY.md so the
// links on the Login screen and in Settings open something real.
// Contact email is the owner's real support address.
// ─────────────────────────────────────────────────────────────────
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../config';

const SUPPORT_EMAIL = 'apomahmud1@gmail.com';

const TERMS = `Terms of Use — Tayyb 2

Last updated: 1 December 2026
App: Tayyb 2 (Android package com.tayyb2.app)
Contact: ${SUPPORT_EMAIL}

1. You must be 18 or older
By using Tayyb 2 you confirm you are at least 18 years old. If you are under 18, do not use this app.

2. Only approved hosts go live
Viewers can watch, chat and send gifts. Only hosts approved by us can start a live room. If you apply to be a host, we may accept or reject your application, and we may remove your host status at any time if you break these terms.

3. Behave properly
Do not post or do anything that is illegal, sexual with minors, harassing, threatening, hateful, violent, or that shares someone's private information without their permission. Do not pretend to be someone else. Do not try to cheat, hack or break the app. We can warn, suspend or permanently close any account that breaks these terms, and we do not have to give a reason in advance.

4. Coins, gifts and diamonds
Coins are bought by recharge and used to send gifts in the app. Gift prices are shown in the app (Rose 10 coins … Castle 9,999 coins). A host receives Diamonds for gifts sent to them: 1 gift coin = 1 diamond. Coins, diamonds and gifts have no cash value inside the app and cannot be transferred to another user. They are not money until a withdrawal is approved and paid (see section 5). Recharge payments are final, except where the law says otherwise. If a recharge fails, tell support with the payment proof.

5. Withdrawals — read this carefully
Hosts can request a withdrawal of their diamonds (bKash / Nagad / Bank / USDT). A request is not a payment: our team reviews every request first, and we may ask for proof of identity. We may delay or refuse a withdrawal if we suspect fraud, fake activity, or a broken rule. Real withdrawals need a real payment setup. Until that is set up, withdrawal requests in the app are recorded only — no real money is sent.

6. Live content is your responsibility
What you say or show live is your responsibility. Live rooms are monitored only as the law and our safety rules allow. If someone reports you, we may review the report and take action.

7. The app is provided "as is"
Tayyb 2 is provided as it is, without a promise that it will always work without interruption. We may change, pause or close parts of the app at any time.

8. Changes to these terms
We may update these terms. If you keep using Tayyb 2 after an update, you accept the new terms. If you do not accept them, stop using the app.`;

const PRIVACY = `Privacy Policy — Tayyb 2

Last updated: 1 December 2026
App: Tayyb 2 (Android package com.tayyb2.app)
Contact: ${SUPPORT_EMAIL}

1. Who we are
Tayyb 2 is a live video social app for adults (18+) only. Only approved hosts can go live. Viewers can watch, chat, send gifts, and apply to become a host.

2. Information we collect
• Account information: your name and email address (from Google sign-in), and your profile information.
• Camera and microphone: only when you go live or join a live room with video/audio on. We do not record your camera or microphone outside a live session you joined.
• Live content and messages: video, audio and chat messages you send in live rooms and party rooms, so other people in the room can see and hear them.
• Coins, gifts and wallet: your coin balance, diamonds, earnings, gift history and withdrawal requests (including the payment method and account details you give us for a withdrawal — bKash / Nagad / Bank / USDT).
• Device information: device type, app version and basic technical logs needed to keep the app working and to stop abuse.

3. How we use it
• To run the app: login, live video, chat, gifts, wallet and withdrawals.
• To approve hosts, review withdrawal requests, and keep the app safe.
• To reply to you if you contact support.
• We do not sell your personal information to anyone.

4. Who we share it with
• Other users: what you show in a live room or in chat is visible to the people in that room — that is the point of a live app.
• Service providers: our video provider (Agora) carries the live video/audio, and our database provider (Supabase) stores your account and wallet data. They only process data to run the service.
• Payments: recharge and withdrawal payments are handled by the payment method you choose. We do not store your full bank/card details in the app.
• Law: we will share information if the law requires it.

5. Your choices
• You can edit your profile and stop going live at any time.
• You can ask us to delete your account and your personal data by emailing the support address above. We will keep only what the law says we must keep (for example, payment records).
• You can turn off camera/microphone permission in your phone settings — but then you cannot go live.

6. Children
Tayyb 2 is 18+ only. If you are under 18, do not use this app. If we learn that a user is under 18, we will close that account.

7. Data safety
We take reasonable steps to protect your data, but no internet service is 100% secure. Do not share passwords, OTP codes or bank PINs with anyone — including people who say they work for Tayyb 2.

8. Changes
If this policy changes, we will update the date above and tell you in the app. If you keep using Tayyb 2 after a change, you accept the new policy.`;

export default function LegalScreen({ route, navigation }) {
  const doc = (route.params && route.params.doc) || 'terms';
  const isTerms = doc !== 'privacy';
  return (
    <View style={styles.bg}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          {isTerms ? 'User Agreement' : 'Privacy Policy'}
        </Text>
        <Text style={styles.spacer}> </Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.body}>{isTerms ? TERMS : PRIVACY}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { color: COLORS.purple, fontSize: 16, fontWeight: 'bold' },
  bg: { backgroundColor: '#fff', flex: 1, paddingTop: 56 },
  body: { color: '#374151', fontSize: 14, lineHeight: 21 },
  scroll: { padding: 20, paddingBottom: 40 },
  spacer: { width: 60 },
  title: { fontSize: 17, fontWeight: 'bold' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
