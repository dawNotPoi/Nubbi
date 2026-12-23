import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import "./style.css";
import "../meeting-dialog.css";
import { useId, useRef, type ReactElement } from "react";
import MeetingInvitationButton from "../MeetingInvitationButton";
import { useCreateMeetingForm, type CreateMeetingModalProps } from "./useCreateMeetingForm";

/**
 * 渲染可复用的创建会议弹窗，并在打开时重置默认表单值。
 * @param props 打开状态、所选日期与创建完成、关闭回调。
 * @returns 创建会议弹窗。
 */
export default function CreateMeetingModal(props: CreateMeetingModalProps): ReactElement {
  const { open, onClose } = props;
  const { formData, setFormData, createdMeeting, creating, handleCreate, minDate, minTime } =
    useCreateMeetingForm(props);
  const titleRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  return (
    <>
      <Modal
        className="home-workspace meeting-dialog"
        fixedHeader
        bodyClassName="meeting-dialog-body"
        title="创建会议"
        open={open}
        onCancel={onClose}
        confirmLoading={creating}
        maskClosable={!creating}
        showClose={!creating}
        initialFocus={titleRef}
        footer={
          <div className="meeting-dialog-actions">
            <Button variant="outline" disabled={creating} onClick={onClose}>
              取消
            </Button>
            <Button variant="primary" type="submit" form={formId} loading={creating}>
              创建会议
            </Button>
          </div>
        }
      >
        <form
          id={formId}
          className="meeting-form"
          onSubmit={(event) => {
            event.preventDefault();
            void handleCreate();
          }}
        >
          <fieldset disabled={creating} className="meeting-form-fields">
            <label className="meeting-field">
              会议名称
              <Input
                ref={titleRef}
                required
                maxLength={200}
                placeholder="输入会议名称"
                value={formData.title}
                onChange={(event) => setFormData({ ...formData, title: event.target.value })}
              />
            </label>
            <div className="meeting-schedule-fields">
              <div className="meeting-field">
                <label htmlFor="meeting-date">会议日期</label>
                <DatePicker
                  id="meeting-date"
                  label="会议日期"
                  value={formData.date}
                  minDate={minDate}
                  disabled={creating}
                  onChange={(date) => {
                    if (date) setFormData({ ...formData, date });
                  }}
                />
              </div>
              <div className="meeting-field">
                <label htmlFor="meeting-start-time">开始时间</label>
                <TimePicker
                  id="meeting-start-time"
                  label="选择开始时间"
                  value={formData.time}
                  disabled={creating}
                  min={minTime}
                  onChange={(time) => setFormData({ ...formData, time })}
                />
              </div>
            </div>
            <fieldset className="meeting-duration">
              <legend>时长（分钟）</legend>
              <div className="duration-options">
                {[30, 45, 60, 120].map((duration) => (
                  <label className="duration-option" key={duration}>
                    <input
                      type="radio"
                      name="duration"
                      value={duration}
                      checked={formData.duration === duration}
                      onChange={() => setFormData({ ...formData, duration })}
                    />
                    <span>{duration}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="meeting-field">
              <label htmlFor="meeting-password">
                入会密码 <small>选填</small>
              </label>
              <PasswordInput
                id="meeting-password"
                autoComplete="new-password"
                maxLength={200}
                value={formData.password}
                onChange={(event) => setFormData({ ...formData, password: event.target.value })}
              />
            </div>
          </fieldset>
        </form>
      </Modal>
      {createdMeeting && (
        <MeetingInvitationButton
          key={createdMeeting._id}
          initiallyOpen
          hideTrigger
          id={createdMeeting._id}
          title={createdMeeting.title}
          startTime={createdMeeting.startTime}
          hasPassword={createdMeeting.hasPassword}
        />
      )}
    </>
  );
}
