-- RLS policies for users
CREATE POLICY "select_users" ON users FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_users" ON users FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_users" ON users FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- RLS policies for offers
CREATE POLICY "select_offers" ON offers FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_offers" ON offers FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_offers" ON offers FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "delete_offers" ON offers FOR DELETE TO authenticated USING (true);

-- RLS policies for orders
CREATE POLICY "select_orders" ON orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_orders" ON orders FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_orders" ON orders FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- RLS policies for referrals
CREATE POLICY "select_referrals" ON referrals FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_referrals" ON referrals FOR INSERT TO authenticated WITH CHECK (true);

-- RLS policies for tickets
CREATE POLICY "select_tickets" ON tickets FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_tickets" ON tickets FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_tickets" ON tickets FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- RLS policies for ticket_messages
CREATE POLICY "select_ticket_messages" ON ticket_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_ticket_messages" ON ticket_messages FOR INSERT TO authenticated WITH CHECK (true);

-- RLS policies for notification_settings
CREATE POLICY "select_notification_settings" ON notification_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_notification_settings" ON notification_settings FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_notification_settings" ON notification_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- RLS policies for trade_reviews
CREATE POLICY "select_trade_reviews" ON trade_reviews FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_trade_reviews" ON trade_reviews FOR INSERT TO authenticated WITH CHECK (true);

-- RLS policies for audit_logs
CREATE POLICY "select_audit_logs" ON audit_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_audit_logs" ON audit_logs FOR INSERT TO authenticated WITH CHECK (true);

-- RLS policies for wallet_transactions
CREATE POLICY "select_wallet_transactions" ON wallet_transactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_wallet_transactions" ON wallet_transactions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "update_wallet_transactions" ON wallet_transactions FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- RLS policies for channel_membership_checks
CREATE POLICY "select_channel_membership_checks" ON channel_membership_checks FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert_channel_membership_checks" ON channel_membership_checks FOR INSERT TO authenticated WITH CHECK (true);

-- RLS policies for bot_settings
CREATE POLICY "select_bot_settings" ON bot_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "update_bot_settings" ON bot_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Indexes for performance
CREATE INDEX idx_offers_user_id ON offers(user_id);
CREATE INDEX idx_offers_status ON offers(status);
CREATE INDEX idx_offers_type ON offers(type);
CREATE INDEX idx_orders_buyer_id ON orders(buyer_id);
CREATE INDEX idx_orders_seller_id ON orders(seller_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_offer_id ON orders(offer_id);
CREATE INDEX idx_referrals_referrer_id ON referrals(referrer_id);
CREATE INDEX idx_tickets_user_id ON tickets(user_id);
CREATE INDEX idx_audit_logs_admin_id ON audit_logs(admin_id);
CREATE INDEX idx_wallet_transactions_user_id ON wallet_transactions(user_id);
CREATE INDEX idx_users_referral_code ON users(referral_code);
