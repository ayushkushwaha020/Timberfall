import React from 'react';
import { ToolId } from '../types/game';

interface ToolIconProps {
  toolId: ToolId;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ toolId, className = 'h-7 w-7' }) => {
  switch (toolId) {
    case 'hatchet':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 29.5L21 15L23.5 17.2L11.2 31.4C10 32.2 8.2 31.8 7.8 30.8C7.5 30.1 7.8 29.9 8.5 29.5Z"
            fill="#92400E"
            stroke="#FDE68A"
            strokeWidth="1.2"
          />
          <path
            d="M17.5 13L25.5 7.5C28.8 10.4 29.2 14.8 26.8 18.8L19.8 15.2L17.5 13Z"
            fill="#D97706"
            stroke="#FEF3C7"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M25.5 8.5C28.2 11.2 28.4 14.5 26.5 18"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'felling_axe':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 29.5L24.5 11L26.8 13L10.4 31.5L8 29.5Z"
            fill="#A16207"
            stroke="#FDE047"
            strokeWidth="1.1"
          />
          <path
            d="M17.2 9.5C20.5 7 25 6.8 29 9.2C27.5 12.2 28 15.8 30.2 18.5C26 20 22 18.5 19.2 15.8L17.2 9.5Z"
            fill="#38BDF8"
            stroke="#E0F2FE"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M21 8.5C23.5 7.5 26 7.8 28 9.2M26 17.8C27.5 18 28.8 17.8 29.5 17.5"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'chainsaw':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="5.5"
            y="18.5"
            width="13"
            height="9"
            rx="2.2"
            transform="rotate(-28 5.5 18.5)"
            fill="#EA580C"
            stroke="#FED7AA"
            strokeWidth="1.2"
          />
          <path d="M9.5 15.5L13 13" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M18 16.8L29.5 10.5C31 11.2 31.5 13 30.2 14.5L19.5 20.5L18 16.8Z"
            fill="#CBD5E1"
            stroke="#F8FAFC"
            strokeWidth="1.3"
            strokeDasharray="2.4 1.6"
          />
        </svg>
      );

    case 'twin_saw':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="5"
            y="17.5"
            width="13.5"
            height="10.5"
            rx="2.4"
            transform="rotate(-26 5 17.5)"
            fill="#9333EA"
            stroke="#E9D5FF"
            strokeWidth="1.2"
          />
          <path
            d="M16.5 14.2L28.8 8.2L30 10.8L17.8 16.8Z"
            fill="#E2E8F0"
            stroke="#C084FC"
            strokeWidth="1.1"
          />
          <path
            d="M18.2 19.2L30.5 13.2L31.7 15.8L19.5 21.8Z"
            fill="#E2E8F0"
            stroke="#C084FC"
            strokeWidth="1.1"
          />
        </svg>
      );

    case 'harvester_rig':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect
            x="5.5"
            y="19"
            width="12"
            height="9.5"
            rx="2.2"
            transform="rotate(-25 5.5 19)"
            fill="#065F46"
            stroke="#34D399"
            strokeWidth="1.3"
          />
          <path d="M16 17L23 13.5" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
          <circle
            cx="25.8"
            cy="12.2"
            r="6.2"
            fill="#1E293B"
            stroke="#34D399"
            strokeWidth="1.5"
            strokeDasharray="2.5 1.8"
          />
          <circle cx="25.8" cy="12.2" r="2.2" fill="#FDE047" />
        </svg>
      );
  }
};
