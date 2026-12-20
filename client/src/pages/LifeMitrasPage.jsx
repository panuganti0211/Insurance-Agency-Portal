import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { fetchMbgLms } from '../api/client.js';
import CustomSelect from '../components/CustomSelect.jsx';
import MbgMedalBadge from '../components/MbgMedalBadge.jsx';

export default function LifeMitrasPage({
  lms,
  financialYear,
  refreshKey,
  loading,
  onNewLm,
  onEditLm,
  onDeleteLm,
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [mobileFilter, setMobileFilter] = useState('all');
  const [mbgMap, setMbgMap] = useState(new Map());
  const [openMenuId, setOpenMenuId] = useState(null);
  const listRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchMbgLms({ financialYear })
      .then((res) => {
        if (!active) return;
        const map = new Map();
        for (const item of res?.items || []) {
          if (item?.lmId) {
            map.set(String(item.lmId), item);
          }
        }
        setMbgMap(map);
      })
      .catch(() => {
        if (active) setMbgMap(new Map());
      });
    return () => {
      active = false;
    };
  }, [financialYear, refreshKey]);

  useEffect(() => {
    if (!openMenuId) {
      return undefined;
    }
    const handleOutside = (event) => {
      if (listRef.current && !listRef.current.contains(event.target)) {
        setOpenMenuId(null);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  const filteredLms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lms.filter((lm) => {
      const hasMobile = Boolean(String(lm.mobileNumber || '').trim());
      const isMbgQualified = Boolean(mbgMap.get(String(lm._id))?.isMBGQualified);
      if (mobileFilter === 'with_mobile' && !hasMobile) {
        return false;
      }
      if (mobileFilter === 'no_mobile' && hasMobile) {
        return false;
      }
      if (mobileFilter === 'mbg_qualified' && !isMbgQualified) {
        return false;
      }
      if (!q) {
        return true;
      }
      return [lm.iaCode, lm.name, lm.mobileNumber].some((val) =>
        String(val || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [lms, search, mobileFilter, mbgMap]);

  return (
    <div className="stack-lg">
      <section className="page-hero">
        <div>
          <h2>Life Mitras ({lms.length})</h2>
          <p className="muted-text">
            Manage your Life Mitra roster and open individual LM dashboards.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={onNewLm}>
          <Plus size={16} />
          <span>New LM</span>
        </button>
      </section>

      <section className="table-card">
        <div className="table-toolbar">
          <div className="search-input-wrap wide">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Search by IA code, name, or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="table-controls">
            <CustomSelect
              value={mobileFilter}
              options={[
                { value: 'all', label: `All LMs (${lms.length})` },
                { value: 'mbg_qualified', label: 'MBG Qualified' },
                { value: 'with_mobile', label: 'With Mobile' },
                { value: 'no_mobile', label: 'Missing Mobile' },
              ]}
              onChange={setMobileFilter}
              ariaLabel="Filter LMs"
              align="right"
              className="toolbar-custom-select"
            />
            <span className="muted-text lm-count-label">
              Showing {filteredLms.length} of {lms.length}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="table-empty">Loading Life Mitras...</div>
        ) : (
          <>
            <div className="desktop-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>IA Code</th>
                    <th className="mbg-col" aria-label="MBG Status" />
                    <th>LM Name</th>
                    <th>Mobile Number</th>
                    <th className="action-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLms.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        No Life Mitras found.
                      </td>
                    </tr>
                  ) : (
                    filteredLms.map((lm) => {
                      const mbgInfo = mbgMap.get(String(lm._id));
                      return (
                        <tr
                          key={lm._id}
                          className="clickable-row"
                          onClick={() => navigate(`/lms/${lm._id}`)}
                        >
                          <td>
                            <span className="code-badge">{lm.iaCode}</span>
                          </td>
                          <td className="mbg-col">
                            {mbgInfo?.isMBGQualified ? (
                              <MbgMedalBadge
                                size="md"
                                title={`MBG Qualified — ${mbgInfo.qualificationMethodLabel}`}
                              />
                            ) : null}
                          </td>
                          <td>
                            <strong>{lm.name}</strong>
                          </td>
                          <td>{lm.mobileNumber || '—'}</td>
                          <td
                            className="action-col"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn-view"
                                onClick={() => navigate(`/lms/${lm._id}`)}
                              >
                                <Eye size={14} />
                                <span>View Dashboard</span>
                              </button>
                              <button
                                type="button"
                                className="btn-edit"
                                onClick={() => onEditLm(lm)}
                              >
                                <Pencil size={14} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="btn-delete"
                                onClick={() => onDeleteLm(lm)}
                              >
                                <Trash2 size={14} />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mobile-compact-list" ref={listRef}>
              {filteredLms.length === 0 ? (
                <p className="table-empty">No Life Mitras found.</p>
              ) : (
                filteredLms.map((lm) => {
                  const menuOpen = openMenuId === lm._id;
                  const mbgInfo = mbgMap.get(String(lm._id));
                  return (
                    <div
                      key={lm._id}
                      className="mobile-list-row"
                      onClick={() => navigate(`/lms/${lm._id}`)}
                    >
                      <div className="mobile-list-main">
                        <div className="mobile-lm-top-inline">
                          <span className="code-badge">{lm.iaCode}</span>
                          {mbgInfo?.isMBGQualified ? (
                            <MbgMedalBadge
                              size="sm"
                              title={`MBG Qualified — ${mbgInfo.qualificationMethodLabel}`}
                            />
                          ) : null}
                          <strong className="mobile-list-title">{lm.name}</strong>
                        </div>
                        {lm.mobileNumber ? (
                          <div className="mobile-list-meta">
                            <span>{lm.mobileNumber}</span>
                          </div>
                        ) : null}
                      </div>

                      <div
                        className="mobile-list-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="mobile-row-view-btn"
                          onClick={() => navigate(`/lms/${lm._id}`)}
                          aria-label={`View dashboard for ${lm.name}`}
                        >
                          <Eye size={15} />
                          <span>View</span>
                        </button>

                        <div className="overflow-menu-wrap">
                          <button
                            type="button"
                            className="overflow-menu-trigger"
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label={`More actions for ${lm.name}`}
                            onClick={() =>
                              setOpenMenuId((prev) =>
                                prev === lm._id ? null : lm._id
                              )
                            }
                          >
                            <MoreVertical size={17} />
                          </button>

                          {menuOpen && (
                            <div className="overflow-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                className="overflow-menu-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/lms/${lm._id}`);
                                }}
                              >
                                <Eye size={14} />
                                <span>View Dashboard</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="overflow-menu-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onEditLm(lm);
                                }}
                              >
                                <Pencil size={14} />
                                <span>Edit LM</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="overflow-menu-item danger"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDeleteLm(lm);
                                }}
                              >
                                <Trash2 size={14} />
                                <span>Delete LM</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
