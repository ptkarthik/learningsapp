import nodemailer from 'nodemailer';
import { devOutbox, type Db } from '@devskill/db';
import type { AppConfig } from '../config.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  readonly transport: 'dev-outbox' | 'smtp';
  send(msg: MailMessage): Promise<void>;
}

export const MAILER = Symbol('MAILER');

/** Development transport: stores mail in the dev_outbox table, readable at /dev/mailbox. Not a real send. */
export class DevOutboxMailer implements Mailer {
  readonly transport = 'dev-outbox' as const;
  constructor(private readonly db: Db) {}
  async send(msg: MailMessage) {
    await this.db
      .insert(devOutbox)
      .values({ to: msg.to, subject: msg.subject, text: msg.text, html: msg.html ?? null });
  }
}

export class SmtpMailer implements Mailer {
  readonly transport = 'smtp' as const;
  private readonly tx;
  constructor(
    smtpUrl: string,
    private readonly from: string,
  ) {
    this.tx = nodemailer.createTransport(smtpUrl);
  }
  async send(msg: MailMessage) {
    await this.tx.sendMail({ from: this.from, ...msg });
  }
}

export function createMailer(config: AppConfig, db: Db): Mailer {
  return config.EMAIL_TRANSPORT === 'smtp'
    ? new SmtpMailer(config.SMTP_URL!, config.EMAIL_FROM)
    : new DevOutboxMailer(db);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function actionEmail(opts: {
  to: string;
  subject: string;
  intro: string;
  actionLabel: string;
  url: string;
}): MailMessage {
  return {
    to: opts.to,
    subject: opts.subject,
    text: `${opts.intro}\n\n${opts.actionLabel}: ${opts.url}\n\nIf you did not request this, you can ignore this email.\n— DevSkill AI`,
    html: `<p>${escape(opts.intro)}</p><p><a href="${escape(opts.url)}">${escape(opts.actionLabel)}</a></p><p style="color:#666">If you did not request this, you can ignore this email.<br>— DevSkill AI</p>`,
  };
}
