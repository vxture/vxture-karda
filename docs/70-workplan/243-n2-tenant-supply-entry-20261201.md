# N2 租户统一知识服务入口修复

状态：租户真实登录后复现，修复待CI和上线。

- [x] 租户工作区00000000…0210正常登录。
- [x] 复现/channels/public和/channels/services仍调用退休API，页面unified_knowledge_supply_required。
- [x] 两页面复用现有SupplyPanel和/api/knowledge/supply，保留租户导航及原页面标题；不修改接口授权、成员角色或平台配置。
- [ ] 阶段CI、上线。
- [ ] 租户可发现政府采购公开库，读取精确公开版本与来源引用，私有测试库不在公开目录。
- [ ] 真实租户维护范围及双端退出验收。

OCR/向量原调用继续暂停，Atlas#152未收口；本修复不调用模型。前序241/242最终记录随本功能PR提交。
