/** User-facing storage states; this module contains no server credentials or runtime. */
export const inventoryMessages:Record<string,string>={
 inventory_unconfigured:'库存维护身份尚未配置，暂不能新增原件；请检查平台库存服务和产品配置',
 inventory_baseline_required:'库存基线尚未获平台确认；请完成盘点与同步后再上传',
 inventory_stale:'库存或容量状态已陈旧，请先恢复库存同步',
 inventory_inventory_stale:'库存或容量状态已陈旧，请先恢复库存同步',
 inventory_quota_unconfigured:'平台尚未配置存储容量，请由平台管理人员处理',
 inventory_subject_disabled:'运营成本主体已停用，暂不能增加库存',
 inventory_subject_not_ready:'运营库存维护条件尚未就绪，请检查平台绑定及维护授权',
 inventory_quota_exceeded:'可用存储容量不足，请先处理容量后再上传',
 capacity_exceeded:'可用存储容量不足，本次新增原件未获准入',
 inventory_ownership_required:'保留对象的归属或大小尚未核实，已停止新增库存',
 inventory_ownership_conflict:'同一物理对象存在跨范围归属冲突，请核实责任归属',
 inventory_authorization_revoked:'库存维护授权已失效，请处理平台授权后恢复同步',
 inventory_retry_pending:'原库存快照正在等待补报，请先查看库存同步状态',
 inventory_unavailable:'库存同步服务暂不可用，原件预留及待报快照仍保留',
 METERING_PROFILE_DISABLED:'平台库存维护配置尚未启用，暂不能新增原件',
 REPORTER_REVOKED:'平台已撤销库存维护身份，暂不能新增原件',
 REPORTER_SCOPE_MISMATCH:'库存维护身份与产品环境不符，已停止本次写入',
 GAUGE_SNAPSHOT_CONFLICT:'库存采样水位冲突，请先完整盘点并恢复同步'
};
